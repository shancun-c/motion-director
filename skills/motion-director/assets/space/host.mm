// Motion Director • Headless frame transport. All scene input is numeric data.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

#ifdef MD_METAL
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#else
// C++ equivalent of the small set of Metal vector operations used in loom.metal.
using std::min, std::max, std::clamp, std::abs, std::sin, std::cos;
using std::exp, std::sqrt, std::pow, std::floor, std::ceil;
using uint = uint32_t;
using float2 = float __attribute__((ext_vector_type(2)));
using float3 = float __attribute__((ext_vector_type(3)));
using float4 = float __attribute__((ext_vector_type(4)));
using uchar4 = uint8_t __attribute__((ext_vector_type(4)));
inline float2 f2(float x, float y) { return {x,y}; }
inline float3 f3(float x) { return (float3)x; }
inline float3 f3(float x, float y, float z) { return {x,y,z}; }
inline float3 f3(float x, float2 yz) { return {x,yz.x,yz.y}; }
inline float dot(float2 a, float2 b) { return a.x*b.x + a.y*b.y; }
inline float dot(float3 a, float3 b) { return a.x*b.x + a.y*b.y + a.z*b.z; }
inline float length(float3 a) { return sqrt(dot(a,a)); }
inline float3 normalize(float3 a) { return a / length(a); }
inline float3 reflect(float3 a, float3 n) { return a - 2.f*dot(n,a)*n; }
inline float3 cross(float3 a, float3 b) { return a.yzx*b.zxy - a.zxy*b.yzx; }
inline float saturate(float x) { return clamp(x,0.f,1.f); }
inline float fract(float x) { return x - floor(x); }
inline float smoothstep(float a, float b, float x) {
    float t = saturate((x-a)/(b-a));
    return t*t*(3.f-2.f*t);
}
template <class T> inline T mix(T a, T b, float t) { return a + t*(b-a); }
#define float2(...) f2(__VA_ARGS__)
#define float3(...) f3(__VA_ARGS__)
#include "loom.metal"
#endif

static int run(char *argv[]) {
    uint32_t w = std::atoi(argv[3]), h = std::atoi(argv[4]);
    uint32_t samples = std::atoi(argv[5]), stride = std::atoi(argv[6]), count = std::atoi(argv[7]);
    if (!w || !h || w>8192 || h>8192 || !samples || samples>128 || stride<14 || stride>141) return 2;
    size_t outputBytes = w*h*4, inputBytes = samples*stride*16;
    FILE *packets = std::fopen(argv[2], "rb");
    if (!packets) { std::perror("Scene packets"); return 2; }
#ifdef MD_METAL
    id<MTLDevice> device = MTLCreateSystemDefaultDevice();
    if (!device) { std::fprintf(stderr, "No Metal device. Try --backend cpu\n"); return 2; }
    NSError *err = nil;
    NSString *source = [NSString stringWithContentsOfFile:[NSString stringWithUTF8String:argv[1]]
                                                encoding:NSUTF8StringEncoding error:&err];
    if (!source) { std::fprintf(stderr, "%s\n", err.description.UTF8String); return 2; }
    id<MTLLibrary> library = [device newLibraryWithSource:source options:nil error:&err];
    if (!library) { std::fprintf(stderr, "%s\n", err.description.UTF8String); return 2; }
    id<MTLFunction> kernel = [library newFunctionWithName:@"render"];
    id<MTLComputePipelineState> pipe = [device newComputePipelineStateWithFunction:kernel error:&err];
    if (!pipe) { std::fprintf(stderr, "%s\n", err.description.UTF8String); return 2; }
    id<MTLCommandQueue> queue = [device newCommandQueue];
    id<MTLBuffer> scene = [device newBufferWithLength:inputBytes options:MTLResourceStorageModeShared];
    id<MTLBuffer> image = [device newBufferWithLength:outputBytes options:MTLResourceStorageModeShared];
    if (!queue || !scene || !image) { std::fprintf(stderr, "Metal allocation failed\n"); return 2; }
    void *in = scene.contents, *out = image.contents;
    uint32_t info[] = {w,h,samples,stride};
#else
    std::vector<float4> scene(inputBytes / 16);
    std::vector<uchar4> image(w*h);
    auto in = scene.data();
    auto out = image.data();
#endif
    for (uint32_t frame=0; frame<count; ++frame) {
        if (std::fread(in, 1, inputBytes, packets) != inputBytes) {
            std::fprintf(stderr, "Truncated packet at frame %u\n", frame); return 2;
        }
#ifdef MD_METAL
        @autoreleasepool {
            id<MTLCommandBuffer> cmd = [queue commandBuffer];
            id<MTLComputeCommandEncoder> enc = [cmd computeCommandEncoder];
            if (!cmd || !enc) { std::fprintf(stderr, "Could not encode GPU commands\n"); return 2; }
            [enc setComputePipelineState:pipe];
            [enc setBuffer:scene offset:0 atIndex:0];
            [enc setBuffer:image offset:0 atIndex:1];
            [enc setBytes:info length:sizeof(info) atIndex:2];
            [enc dispatchThreadgroups:MTLSizeMake((w+15)/16,(h+7)/8,1)
                threadsPerThreadgroup:MTLSizeMake(16,8,1)];
            [enc endEncoding];
            [cmd commit];
            [cmd waitUntilCompleted];
            if (cmd.status != MTLCommandBufferStatusCompleted) {
                std::fprintf(stderr, "Metal failure at frame %u: %s\n", frame, cmd.error.description.UTF8String);
                return 2;
            }
        }
#else
        std::atomic<uint32_t> row{0};
        auto paint = [&]() {
            for (;;) {
                uint32_t y = row++;
                if (y>=h) break;
                for (uint32_t x=0; x<w; ++x) {
                    float3 c = pixel(in, x, y, w, h, samples, stride);
                    out[y*w+x] = {uint8_t(c.x), uint8_t(c.y), uint8_t(c.z), 255};
                }
            }
        };
        std::vector<std::thread> workers;
        uint32_t threads = std::min(16u,std::thread::hardware_concurrency());
        for (uint32_t t=1; t<threads; ++t) workers.emplace_back(paint);
        paint();
        for (auto &worker : workers) worker.join();
#endif
        if (std::fwrite(out, 1, outputBytes, stdout) != outputBytes) return 2;
        if (count>1 && ((frame+1)%30==0 || frame+1==count)) {
            std::fprintf(stderr, "Rendered %u/%u\n", frame+1, count);
        }
    }
    return std::fclose(packets) || std::fflush(stdout) ? 2 : 0;
}

int main(int argc, char *argv[]) {
    if (argc != 8) return 2;
#ifdef _WIN32
    // FFmpeg expects fixed-size RGBA frames. Never expand 0x0a to CRLF in this pipe.
    if (_setmode(_fileno(stdout), _O_BINARY) == -1) {
        std::perror("Binary frame output");
        return 2;
    }
#endif
#ifdef MD_METAL
    @autoreleasepool { return run(argv); }
#else
    return run(argv);
#endif
}
