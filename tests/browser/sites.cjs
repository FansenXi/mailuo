// Generated site directories are selected here, never imported as source
// modules. The production check must ignore any instrumentation override.
const {resolve}=require('node:path');
exports.productSite=resolve(__dirname,'../../apps/web-react/dist');
exports.acceptanceSite=resolve(process.env.MAILUO_SERVICE_SITE||resolve(__dirname,'../../apps/web-react/dist-acceptance'));
