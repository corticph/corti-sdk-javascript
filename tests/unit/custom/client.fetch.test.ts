import { CortiClient } from "../../../src";
import { setDefaultWithCredentials } from "../../../src/custom/utils/withCredentialsConfig";

const okResponse = () => new Response("{}", { headers: { "Content-Type": "application/json" } });

const makeClient = (fetchFn: typeof fetch, extra: Partial<CortiClient.Options> = {}) =>
    new CortiClient({
        environment: "eu",
        tenantName: "test-tenant",
        auth: { accessToken: "fake-token" },
        fetch: fetchFn,
        ...extra,
    } as CortiClient.Options);

describe("CortiClient.fetch", () => {
    afterEach(() => {
        setDefaultWithCredentials(undefined);
    });

    it("resolves relative paths against the API base URL, not the auth server", async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(okResponse());

        await makeClient(fetchFn).fetch("/interactions");

        expect(fetchFn.mock.calls[0][0]).toBe("https://api.eu.corti.app/v2/interactions");
        const headers = new Headers(fetchFn.mock.calls[0][1]?.headers);
        expect(headers.get("Authorization")).toBe("Bearer fake-token");
        expect(headers.get("Tenant-Name")).toBe("test-tenant");
    });

    it("sends auth headers for absolute API URLs", async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(okResponse());

        await makeClient(fetchFn).fetch("https://api.eu.corti.app/v2/interactions");

        const headers = new Headers(fetchFn.mock.calls[0][1]?.headers);
        expect(headers.get("Authorization")).toBe("Bearer fake-token");
    });

    it("does not send auth headers to other hosts", async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(okResponse());

        await makeClient(fetchFn).fetch("https://example.com/hook");

        const headers = new Headers(fetchFn.mock.calls[0][1]?.headers);
        expect(headers.get("Authorization")).toBeNull();
    });

    it("uses a custom baseUrl when one is configured", async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(okResponse());

        await makeClient(fetchFn, { baseUrl: "https://proxy.example.com" } as Partial<CortiClient.Options>).fetch(
            "/interactions",
        );

        expect(fetchFn.mock.calls[0][0]).toBe("https://proxy.example.com/interactions");
    });

    it("applies the global withCredentials default unless the caller sets credentials", async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(okResponse());
        const client = makeClient(fetchFn, { withCredentials: true } as Partial<CortiClient.Options>);

        await client.fetch("/interactions");
        await client.fetch("/interactions", { credentials: "omit" });

        expect(fetchFn.mock.calls[0][1]?.credentials).toBe("include");
        expect(fetchFn.mock.calls[1][1]?.credentials).toBe("omit");
    });

    it("passes explicit credentials through without a global default", async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(okResponse());
        const client = makeClient(fetchFn);

        await client.fetch("/interactions");
        await client.fetch("/interactions", { credentials: "omit" });
        await client.fetch("/interactions", { credentials: "same-origin" });

        expect(fetchFn.mock.calls[0][1]?.credentials).toBeUndefined();
        expect(fetchFn.mock.calls[1][1]?.credentials).toBe("omit");
        expect(fetchFn.mock.calls[2][1]?.credentials).toBe("same-origin");
    });

    it("keeps a Request's method and body when init is also given", async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(okResponse());
        const request = new Request("https://api.eu.corti.app/v2/interactions", {
            method: "POST",
            body: JSON.stringify({ a: 1 }),
            headers: { "Content-Type": "application/json" },
        });

        await makeClient(fetchFn).fetch(request, { headers: { "X-Extra": "1" } });

        const [url, init] = fetchFn.mock.calls[0];
        expect(url).toBe("https://api.eu.corti.app/v2/interactions");
        expect(init?.method).toBe("POST");
        expect(new TextDecoder().decode(init?.body as ArrayBuffer)).toBe('{"a":1}');
        const headers = new Headers(init?.headers);
        expect(headers.get("X-Extra")).toBe("1");
        expect(headers.get("Authorization")).toBe("Bearer fake-token");
    });

    it("lets init override a Request's method like native fetch", async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(okResponse());
        const request = new Request("https://api.eu.corti.app/v2/interactions/1", { method: "GET" });

        await makeClient(fetchFn).fetch(request, { method: "DELETE" });

        expect(fetchFn.mock.calls[0][1]?.method).toBe("DELETE");
    });

    it("keeps a Request's method and body without init", async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(okResponse());
        const request = new Request("https://api.eu.corti.app/v2/interactions", { method: "POST", body: "payload" });

        await makeClient(fetchFn).fetch(request);

        const init = fetchFn.mock.calls[0][1];
        expect(init?.method).toBe("POST");
        expect(new TextDecoder().decode(init?.body as ArrayBuffer)).toBe("payload");
    });

    it("applies credentials for Request inputs", async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(okResponse());
        const client = makeClient(fetchFn, { withCredentials: true } as Partial<CortiClient.Options>);

        await client.fetch(new Request("https://api.eu.corti.app/v2/interactions"));
        await client.fetch(new Request("https://api.eu.corti.app/v2/interactions", { credentials: "omit" }));
        await client.fetch(new Request("https://api.eu.corti.app/v2/interactions"), { credentials: "omit" });

        expect(fetchFn.mock.calls[0][1]?.credentials).toBe("include");
        expect(fetchFn.mock.calls[1][1]?.credentials).toBe("omit");
        expect(fetchFn.mock.calls[2][1]?.credentials).toBe("omit");
    });
});
