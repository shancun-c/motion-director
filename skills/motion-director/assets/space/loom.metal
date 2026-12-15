// Analytic 3D rotor stack. One implementation for Metal and Clang's vector extension.
#ifdef __METAL_VERSION__
#include <metal_stdlib>
using namespace metal;
#define SCENE device const float4 *
#else
#define SCENE const float4 *
#endif

struct Hit {
    float distance;
    int plate;       // -2 bead, -1 open studio, >=0 indexed annulus
    int rim;         // -1 bore, 0 cap, +1 outside
};

inline float sq(float x) { return x*x; }
inline float safeInv(float x) { return 1.f/(abs(x)>1.e-7f ? x : (x<0 ? -1.e-7f : 1.e-7f)); }

inline uint hashBits(uint x) {
    x ^= x>>16; x *= 0x21f0aaadu; x ^= x>>15; x *= 0x735a2d97u; x ^= x>>15;
    return x;
}
inline float random01(uint x) { return float(hashBits(x)>>8) / 16777216.f; }
inline float noise(float2 p) {
    uint v = uint(int(floor(p.x)))*7207u + uint(int(floor(p.y)))*37273u;
    float fx = smoothstep(0.f,1.f,fract(p.x)), fy = smoothstep(0.f,1.f,fract(p.y));
    return mix(mix(random01(v),random01(v+7207u),fx),
               mix(random01(v+37273u),random01(v+44480u),fx),fy);
}
inline float2 local(float2 yz, float4 ring) {
    return float2(yz.x*ring.y+yz.y*ring.z, yz.y*ring.y-yz.x*ring.z);
}

// Clip against the slab first. The 2D problem that remains is an ellipse interval
// with the inner interval removed. Plates occupy disjoint X slabs so the first
// hit in sorted order is also the nearest, even when looking down the whole axis.
inline Hit trace(SCENE s, float3 o, float3 d, float limit) {
    Hit best = {limit,-1,0};
    float3 delta = o - s[12].xyz;
    float b = dot(delta,d), c = dot(delta,delta)-sq(s[7].w);
    if (b<0.f && b*b>=c) {
        float t = -b-sqrt(b*b-c);
        if (t>0.f && t<limit) best = {t,-2,0};
    }

    float4 dims = s[9], stack = s[10];
    float3 inv = float3(safeInv(d.x),safeInv(d.y),safeInv(d.z));
    float3 rel = o - float3(0.f,stack.z,0.f);
    float3 extent = float3(stack.w+dims.w,dims.x,dims.x);
    float3 a = (-extent-rel)*inv, z = (extent-rel)*inv;
    float first = max(0.f,max(min(a.x,z.x),max(min(a.y,z.y),min(a.z,z.z))));
    float last = min(best.distance,min(max(a.x,z.x),min(max(a.y,z.y),max(a.z,z.z))));
    if (first>last) return best;

    int n = int(stack.x);
    int begin = clamp(int((o.x+first*d.x+stack.w)/stack.y+.5f),0,n-1);
    int end = clamp(int((o.x+last*d.x+stack.w)/stack.y+.5f),0,n-1);
    int step = d.x>0.f ? 1 : -1;
    for (int i=begin; i>=0 && i<n && (i-end)*step<=0; i+=step) {
        float4 ring = s[13+i];
        float t = (ring.x-o.x)*inv.x, dt = dims.w*abs(inv.x);
        float enter = max(0.f,t-dt), leave = min(best.distance,t+dt);
        if (enter>leave) continue;
        float2 radii = dims.xy*ring.w;
        float2 p = local(rel.yz+enter*d.yz,ring)/radii;
        float r2 = dot(p,p);
        if (r2<=1.f && r2>=sq(dims.z)) return {enter,i,0};
        float2 v = local(d.yz,ring)/radii;
        float aa = dot(v,v), bb = dot(p,v);
        bool outer = r2>1.f;
        if (aa<1.e-14f || (outer && bb>=0.f)) continue;
        float cc = r2 - (outer ? 1.f : sq(dims.z));
        float discr = bb*bb-aa*cc;
        if (discr<0.f) continue;
        float offset = outer ? cc/(-bb+sqrt(discr)) : (sqrt(discr)-bb)/aa;
        if (enter+offset<=leave) return {enter+offset,i,outer ? 1 : -1};
    }
    return best;
}

// Window bars are anchored to world space. The same light mask crosses both
// the ceramics and their projected shadows.
inline float windowMask(SCENE s, float3 p) {
    float2 uv = p.xz - p.y * s[4].xz / s[4].y;
    float u = uv.x + .56f*uv.y, v = uv.y - .37f*uv.x;
    float beam = smoothstep(-7.2f,-6.55f,u)*(1.f-smoothstep(6.f,6.8f,u));
    beam *= 1.f - .77f*smoothstep(3.45f,3.92f,u)*(1.f-smoothstep(4.10f,4.57f,u));
    beam *= 1.f - .77f*smoothstep(-4.65f,-4.18f,u)*(1.f-smoothstep(-4.02f,-3.55f,u));
    beam *= 1.f - .68f*smoothstep(3.52f,4.02f,v)*(1.f-smoothstep(4.31f,4.78f,v));
    return beam;
}

inline float3 studio(SCENE s, float3 o, float3 d, float3 sun) {
    float3 plaster = s[8].xyz;
    float3 farPoint = o + d*32.f;
    float v = farPoint.z*.48f + farPoint.y*.86f - farPoint.x*.29f;
    float band = smoothstep(-2.8f,-.8f,v)*(1.f-smoothstep(3.42f,5.42f,v));
    float3 wall = plaster*(.69f+.14f*band+.025f*noise(farPoint.zy*3.f)+.2f*max(0.f,d.y));
    if (d.y >= -1.e-5f) return wall;
    float t = -o.y/d.y;
    if (t>70.f) return wall;
    float3 p = o + d*t;
    float dist = length(p);
    if (dist>16.f) return wall;
    float beam = windowMask(s,p);
    float texture = .957f + .044f*noise(p.xz*2.4f) + .051f*noise(p.xz*95.f);
    float ao = exp(-.92f*(sq(max(0.f,abs(p.x)-s[10].w))+sq(p.z)));
    float lit = trace(s,p,sun,30.f).plate==-1 ? 1.f : 0.f;
    float3 ambient = s[6].w*float3(.75f,.83f,1.f)*(1.f-.56f*ao);
    float3 direct = float3(1.f,.92f,.79f)*(beam*lit*sun.y*s[5].w*.52f);
    float3 floorColor = plaster*(ambient+direct)*texture;
    return mix(floorColor,wall,smoothstep(6.5f,16.f,dist));
}

inline float3 envReflection(SCENE s, float3 o, float3 d) {
    // Broad window reflections and a thin top light remain legible on small bevels.
    float sky = max(0.f,d.y);
    float box = smoothstep(.35f,.48f,d.y)*(1.f-smoothstep(.77f,.9f,d.y))
                * (1.f-smoothstep(.44f,.51f,abs(d.x-.23f)));
    box *= smoothstep(.018f,.047f,abs(d.x-.11f));
    float strip = smoothstep(.97f,.989f,abs(.85f*d.x+.53f*d.y));
    float3 light = float3(.24f,.30f,.40f)*(.53f+.6f*sky) + float3(.95f,.85f,.69f)*max(0.f,-d.y)
                 + float3(1.f,.96f,.86f)*(box*4.f + strip*3.5f);
    Hit bounce = trace(s,o,d,16.f);
    if (bounce.plate==-1) return light;
    float3 albedo = bounce.plate==-2 ? s[7].xyz : s[5].xyz;
    return mix(light,albedo*(.72f+sky),.94f);
}

inline float3 shade(SCENE s, float3 o, float3 d, float3 sun, float3 hemi) {
    Hit hit = trace(s,o,d,1000.f);
    if (hit.plate==-1) return studio(s,o,d,sun);

    float3 p = o + d*hit.distance;
    float3 n, geometric, albedo;
    float metal = 0.f;
    float polish = .98f;
    if (hit.plate==-2) {
        geometric = n = normalize(p-s[12].xyz);
        albedo = s[7].xyz;
    } else {
        float4 q = s[13+hit.plate], dims = s[9];
        float location = float(hit.plate)/max(1.f,s[10].x-1.f);
        dims.xy *= q.w;
        float2 uv = local(p.yz-float2(s[10].z,0.f),q);
        float2 localN = uv/(dims.xy*dims.xy);
        float rho = sqrt(dot(uv/dims.xy,uv/dims.xy));
        float3 radial = normalize(float3(0.f,localN.x*q.y-localN.y*q.z,localN.y*q.y+localN.x*q.z));
        bool outer = rho>.5f*(1.f+dims.z);
        float3 edge = outer ? radial : -radial;
        float3 cap = float3(p.x>q.x ? 1.f : -1.f,0.f,0.f);
        float toEdge = min(1.f-rho,rho-dims.z)*rho/sqrt(dot(localN,localN));
        float toCap = dims.w-abs(p.x-q.x);
        float bevel = min(dims.w*.53f,.023f);
        geometric = hit.rim==0 ? cap : edge;
        n = normalize(mix(cap,edge,smoothstep(-bevel,bevel,toCap-toEdge)));
        float radius = (rho-dims.z)/(1.f-dims.z);
        float stripe = abs(radius-.235f);
        metal = 1.f-smoothstep(.032f,.048f,stripe);
        float grain = noise(uv*180.f+float2(location*31.f,0.f));
        float pool = noise(uv*7.f+float2(location*13.f,0.f));
        float ripple = .5f+.5f*cos(location*22.f+uv.x*.9f);
        float glaze = .13f + .38f*ripple + .26f*radius + .21f*pool;
        float3 cobalt = mix(s[5].xyz,s[11].xyz,glaze*glaze);
        albedo = mix(cobalt*(.91f+.19f*grain),s[6].xyz,metal);
        float ridge = (radius-.235f)*metal*5.6f;
        n = normalize(n + radial*(ridge + .022f*(grain-.5f)+.025f*(pool-.5f)));
        polish = .7f + .14f*grain;
    }

    // Use the exact facet to offset continuation rays, the bevel normal for shading.
    float3 start = p + geometric*.00015f;
    float facing = saturate(dot(n,sun));
    float visible = facing>0.f && trace(s,start,sun,14.f).plate==-1 ? windowMask(s,p) : 0.f;
    float3 aoRay = normalize(hemi+n);
    Hit occ = trace(s,start,aoRay,2.f);
    float ao = occ.plate==-1 ? 1.f : 1.f-.68f*exp(-occ.distance*1.9f);
    float3 reflected = reflect(d,n);
    float3 env = envReflection(s,start,normalize(reflected+.085f*(1.f-polish)*hemi));
    float3 ambient = mix(float3(1.f,.8f,.64f),float3(.83f,.93f,1.18f),.5f+.5f*n.y);
    ambient *= s[6].w*(.8f+.27f*n.y)*ao;
    float3 direct = float3(1.f,.92f,.75f)*(visible*facing*s[5].w);
    float3 lit = albedo*(ambient+direct);
    float fresnel = .045f+.955f*pow(1.f-saturate(dot(n,-d)),5.f);
    float highlight = pow(saturate(dot(reflected,sun)),polish*polish*350.f)*visible*2.6f;
    float3 glazed = lit*(1.f-.5f*fresnel) + env*(fresnel*polish) + float3(1.f,.85f,.67f)*highlight;
    float3 gold = albedo*(.17f+env+direct*.53f+highlight*3.f);
    return mix(glazed,gold,metal);
}

inline float display(float x, float dither) {
    x = max(0.f,x);
    if (x>.58f) x = 1.f-.42f*exp(-2.38f*(x-.58f));
    return clamp(pow(x,.454545f)*255.f+dither,0.f,255.f);
}

inline float3 pixel(SCENE frames, uint x, uint y, uint w, uint h, uint samples, uint stride) {
    uint key = hashBits(x+65537u*y);
    float3 sum = float3(0.f);
    float lens0 = random01(key+3), lens1 = random01(key+4);
    float light0 = random01(key+5), light1 = random01(key+6);
    float jitter0 = random01(key+7), jitter1 = random01(key+8);
    for (uint i=0; i<samples; ++i) {
        SCENE s = frames+i*stride;
        // Per-pixel rotations of low discrepancy sequences. No evolving RNG state.
        float px = (2.f*(x+fract(jitter0+.754877666f*i))-w)/h;
        float py = (h-2.f*(y+fract(jitter1+.569840296f*i)))/h;
        float lensAngle = 6.2831853f*fract(lens0+.381966f*i);
        float lensRadius = sqrt(fract(lens1+.41421356f*i))*s[0].w;
        float3 lens = lensRadius*(cos(lensAngle)*s[2].xyz + sin(lensAngle)*s[3].xyz);
        float3 o = s[0].xyz+lens;
        float3 d = normalize(s[1].xyz+s[2].w*(px*s[2].xyz+py*s[3].xyz)-lens/s[1].w);
        float azimuth = 6.2831853f*fract(light0+.61803399f*i);
        float v = 2.f*fract(light1+(i+.5f)/samples)-1.f;
        float r = sqrt(max(0.f,1.f-v*v));
        float3 hemi = float3(r*cos(azimuth),v,r*sin(azimuth));
        float3 sun = normalize(s[4].xyz+s[4].w*hemi);
        // Natural lens shading is strongest for wide fields of view.
        float cos2 = 1.f/(1.f+sq(s[2].w)*(px*px+py*py));
        sum += shade(s,o,d,sun,hemi)*mix(1.f,cos2*cos2,s[11].w);
    }
    float3 c = sum*(frames[8].w/samples);
    float dither = random01(key);
    return float3(display(c.x,dither),display(c.y,dither),display(c.z,dither));
}

#ifdef __METAL_VERSION__
kernel void render(SCENE frames [[buffer(0)]], device uchar4 *output [[buffer(1)]],
                   constant uint4 &shape [[buffer(2)]], uint2 pos [[thread_position_in_grid]]) {
    if (pos.x >= shape.x || pos.y >= shape.y) return;
    float3 c = pixel(frames,pos.x,pos.y,shape.x,shape.y,shape.z,shape.w);
    output[pos.y*shape.x+pos.x] = uchar4(uchar3(c),255);
}
#endif
