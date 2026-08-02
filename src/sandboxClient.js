/**
 * Calls an SP-API sandbox operation and returns the parsed JSON response.
 * All sandbox operations only need the access token header.
 */
export async function callSandbox({ baseUrl, path, query, accessToken }) {
  const url = new URL(path, baseUrl);
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url, {
    method: "GET",
    headers: {
      "x-amz-access-token": accessToken,
      "Content-Type": "application/json",
      "User-Agent": "ScalecoreSandboxTester/1.0 (Language=JavaScript)",
    },
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Sandbox call failed (${response.status}): ${errorBody}`);
  }

  return response.json();
}
