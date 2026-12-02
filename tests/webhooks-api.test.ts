import { afterEach, describe, expect, it } from "vite-plus/test";
import { BASE_PATH, createTestClient, mockAxios, resetTestEnv } from "./test-utils";

afterEach(() => {
  resetTestEnv();
});

describe("Webhooks API", () => {
  const monei = createTestClient();
  const id = "a4e1d1dd-e0c2-4f7a-a2b1-2b0f1f9b6b1e";
  const endpoint = `${BASE_PATH}/webhooks`;
  const request = {
    url: "https://example.com/webhook",
    eventTypes: ["CHARGE_SUCCEEDED"],
  };
  const webhook = { id, ...request, enabled: true, createdAt: 1636366897 };

  it("should GET /webhooks through monei.webhooks.list", async () => {
    mockAxios.onGet(endpoint).reply(200, { items: [webhook] });

    const response = await monei.webhooks.list();

    expect(response.items).toEqual([webhook]);
  });

  it("should POST /webhooks through monei.webhooks.create", async () => {
    mockAxios.onPost(endpoint, request).reply(200, { ...webhook, signingSecret: "whsec_test" });

    const response = await monei.webhooks.create(request);

    expect(response.signingSecret).toBe("whsec_test");
  });

  it("should PUT /webhooks/{id} through monei.webhooks.update", async () => {
    const update = { ...request, enabled: false };
    mockAxios.onPut(`${endpoint}/${id}`, update).reply(200, { ...webhook, ...update });

    const response = await monei.webhooks.update(id, update);

    expect(response.enabled).toBe(false);
  });

  it("should DELETE /webhooks/{id} through monei.webhooks.delete", async () => {
    mockAxios.onDelete(`${endpoint}/${id}`).reply(200, { success: true });

    const response = await monei.webhooks.delete(id);

    expect(response.success).toBe(true);
  });
});
