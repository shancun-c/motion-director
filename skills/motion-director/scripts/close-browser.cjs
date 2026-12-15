/* Chrome helpers can retain the other end of a launcher pipe after Chrome
 * exits. Only release our read ends once our own browser has terminated. */
"use strict";

module.exports=async function closeBrowser(browser) {
  const child=browser.process();
  await browser.close();
  if(child && (child.exitCode !== null || child.signalCode !== null)) {
    child.stdout?.destroy();
    child.stderr?.destroy();
  }
};
