import assert from "node:assert/strict";
import test from "node:test";
import { getGoogleClientConfig } from "../controllers/googleController.js";

const createResponse = () => ({
	statusCode: 200,
	body: null,
	status(code) {
		this.statusCode = code;
		return this;
	},
	json(body) {
		this.body = body;
		return this;
	},
});

test("Google client config returns the public client ID", () => {
	const previousClientId = process.env.GOOGLE_CLIENT_ID;
	process.env.GOOGLE_CLIENT_ID = "public-client-id";

	try {
		const response = createResponse();
		getGoogleClientConfig({}, response);

		assert.equal(response.statusCode, 200);
		assert.deepEqual(response.body, { clientId: "public-client-id" });
	} finally {
		if (previousClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
		else process.env.GOOGLE_CLIENT_ID = previousClientId;
	}
});

test("Google client config reports missing server configuration", () => {
	const previousClientId = process.env.GOOGLE_CLIENT_ID;
	const previousConsoleError = console.error;
	delete process.env.GOOGLE_CLIENT_ID;
	console.error = () => {};

	try {
		const response = createResponse();
		getGoogleClientConfig({}, response);

		assert.equal(response.statusCode, 500);
		assert.deepEqual(response.body, { message: "Google sign-in is not configured on the server" });
	} finally {
		if (previousClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
		else process.env.GOOGLE_CLIENT_ID = previousClientId;
		console.error = previousConsoleError;
	}
});
