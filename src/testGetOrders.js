import "dotenv/config";
import { getAccessToken } from "./auth.js";
import { callSandbox } from "./sandboxClient.js";

const accessToken = await getAccessToken({
  clientId: process.env.SPAPI_CLIENT_ID,
  clientSecret: process.env.SPAPI_CLIENT_SECRET,
  refreshToken: process.env.SPAPI_REFRESH_TOKEN,
});

// TEST_CASE_200 is a sandbox trigger key (not a real date) that returns
// a canned "Unshipped" order, per the Orders API sandbox model.
const result = await callSandbox({
  baseUrl: process.env.SPAPI_SANDBOX_BASE_URL,
  path: "/orders/v0/orders",
  query: {
    MarketplaceIds: process.env.SPAPI_MARKETPLACE_ID,
    CreatedAfter: "TEST_CASE_200",
  },
  accessToken,
});

console.log("==========Sandbox response is==========");
console.log(JSON.stringify(result, null, 2));
