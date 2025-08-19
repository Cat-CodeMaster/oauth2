require("dotenv").config();
const express = require("express");
const axios = require("axios");
const crypto = require("crypto");
const session = require("express-session");

const app = express();

app.use(session({
  secret: "dev-only-session-secret",
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false }  // ok for localhost HTTP
}));

const clientID = process.env.GITHUB_CLIENT_ID;
const clientSecret = process.env.GITHUB_CLIENT_SECRET;
const redirectURI = "http://localhost:3000/callback";

// Home
app.get("/", (_req, res) => {
  res.send('<a href="/login">Login with Google</a>');
});

// Step 1: redirect to GitHub
app.get("/login", (req, res) => {
  const state = crypto.randomBytes(16).toString("hex");
  req.session.oauthState = state;

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.append("client_id", clientID);
  url.searchParams.append("redirect_uri", redirectURI);
  url.searchParams.append("response_type", "code");
  url.searchParams.append("scope", "openid email profile");
  url.searchParams.append("state", state);
  url.searchParams.append("access_type", "offline"); // optional (for refresh tokens)

  res.redirect(url.toString());
});

// Step 2/3: GitHub redirects back with code
app.get("/callback", async (req, res) => {
  const { code, state } = req.query;

  if (!code || state !== req.session.oauthState) {
    return res.status(400).send("Invalid state or missing code.");
  }

  try {
    // Exchange code for token
    const tokenResp = await axios.post(
        "https://oauth2.googleapis.com/token",
        new URLSearchParams({
            client_id: clientID,
            client_secret: clientSecret,
            code,
            redirect_uri: redirectURI,
            grant_type: "authorization_code"
        }).toString(),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    const accessToken = tokenResp.data.access_token;

    // Use token to fetch user
    const userResp = await axios.get("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    res.send(`
      <h1>Hello ${userResp.data.login}</h1>
      <img src="${userResp.data.avatar_url}" width="100" />
      <pre>${JSON.stringify(userResp.data, null, 2)}</pre>
    `);
  } catch (err) {
    console.error("OAuth error:", err.response?.data || err.message);
    res.status(500).send("OAuth error: " + (err.response?.data || err.message));
  }
});

// Start server
app.listen(process.env.PORT || 3000, () => {
  console.log(`Running on http://localhost:${process.env.PORT || 3000}`);
});
