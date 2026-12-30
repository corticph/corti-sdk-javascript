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
        expect(fetchFn.mock.calls[1][1]?.credentials).not.toBe("include");
    });
});
