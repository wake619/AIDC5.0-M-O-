import { runDeliveryDemoFlow } from "./delivery-flow.mts";

const result = runDeliveryDemoFlow();

console.log(JSON.stringify(result, null, 2));

if (!result.ok) {
  process.exitCode = 1;
}
