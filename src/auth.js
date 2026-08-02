const LWA_TOKEN_URL = "https://api.amazon.com/auth/o2/token";

/**
 * Exchanges a refresh token for a short-lived LWA access token.
 * Must be called again once the previous access token expires (~1 hour).
 */
export async function getAccessToken({ clientId, clientSecret, refreshToken }) {
  const response = await fetch(LWA_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`LWA token exchange failed (${response.status}): ${errorBody}`);
  }

  const data = await response.json();
  console.log(`=======Obtained new LWA access token (expires in ${data.expires_in} seconds)=======`);
  return data.access_token;
}
