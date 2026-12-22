// The product bundle deliberately has no scene probes. Both standalone
// Chromium checks and the journey runner serve the same instrumented build.
const {resolve}=require('node:path');
module.exports=resolve(process.env.MAILUO_SERVICE_SITE||resolve(__dirname,'../../apps/web-react/dist-acceptance'));
