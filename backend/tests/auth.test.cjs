
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { userModel } = require('../src/models/user.model.ts');
const { tokenBlackListModel } = require('../src/models/tokenBlakclist.model.ts');
const { regiterNewUser, loginUserController, logoutUserController, getMeController } = require('../src/controller/auth.controller.ts');
const { authMiddleware } = require('../src/middlewares/auth.middleware.ts');
const { authRouter } = require('../src/routes/auth.route.ts');
process.env.JWT_SECRET = 'authentication-tests-only';
const response = () => ({
    statusCode: 200, cookies: [], cleared: [],
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    cookie(...args) { this.cookies.push(args); return this; },
    clearCookie(...args) { this.cleared.push(args); return this; },
});
let count = 0;
async function check(name, action) { await action(); console.log('PASS ' + name); count++; }
(async () => {
    await check('Only register, login, session and logout routes are exposed', () => {
        assert.deepEqual(authRouter.stack.filter(layer => layer.route).map(layer => layer.route.path).sort(), ['/register', '/login', '/get-me', '/logout'].sort());
    });
    await check('User model requires username, email and password', () => {
        for (const field of ['username', 'email', 'password']) assert.equal(userModel.schema.path(field).isRequired, true);
        assert.deepEqual(Object.keys(userModel.schema.paths).sort(), ['_id', '__v', 'username', 'email', 'password'].sort());
    });
    await check('Invalid registration input is rejected before persistence', async () => {
        userModel.findOne = async () => { throw Error('Must not query invalid input'); };
        const res = response(); await regiterNewUser({ body: {} }, res); assert.equal(res.statusCode, 400);
    });
    const credentials = { username: 'testuser', email: 'test@example.com', password: 'test-password' };
    let savedUser, sessionToken;
    await check('Registration hashes password and returns an HttpOnly session', async () => {
        userModel.findOne = async () => null;
        userModel.create = async data => { savedUser = { ...data, _id: 'test-user-id' }; return savedUser; };
        const res = response(); await regiterNewUser({ body: credentials }, res);
        assert.equal(res.statusCode, 201); assert.equal(await bcrypt.compare(credentials.password, savedUser.password), true);
        assert.notEqual(savedUser.password, credentials.password); assert.equal(res.cookies[0][2].httpOnly, true);
        sessionToken = res.cookies[0][1]; assert.equal(jwt.verify(sessionToken, process.env.JWT_SECRET).id, savedUser._id);
        assert.equal(res.body.user.username, credentials.username); assert.equal(res.body.user.password, undefined);
    });
    await check('Duplicate username is rejected', async () => {
        userModel.findOne = async () => savedUser;
        const res = response(); await regiterNewUser({ body: credentials }, res); assert.equal(res.statusCode, 409);
    });
    await check('Correct password signs in', async () => {
        userModel.findOne = async () => savedUser;
        const res = response(); await loginUserController({ body: credentials }, res); assert.equal(res.statusCode, 200); assert.equal(res.cookies[0][2].httpOnly, true);
    });
    await check('Wrong password is rejected', async () => {
        const res = response(); await loginUserController({ body: { ...credentials, password: 'wrong-password' } }, res); assert.equal(res.statusCode, 400); assert.equal(res.cookies.length, 0);
    });
    await check('Missing password on an older account is handled safely', async () => {
        userModel.findOne = async () => ({ ...savedUser, password: undefined });
        const res = response(); await loginUserController({ body: credentials }, res); assert.equal(res.statusCode, 400); assert.equal(res.body.message, 'Invalid username or password');
    });
    await check('Session middleware restores identity from the JWT', async () => {
        tokenBlackListModel.findOne = async () => null;
        const req = { cookies: { token: sessionToken } }; let nextCalled = false;
        await authMiddleware(req, response(), () => { nextCalled = true; }); assert.equal(nextCalled, true); assert.equal(req.userId, savedUser._id);
        userModel.findById = async () => savedUser;
        const res = response(); await getMeController(req, res); assert.equal(res.statusCode, 200); assert.equal(res.body.user.username, credentials.username);
    });
    await check('Requests without a session are rejected', async () => {
        const res = response(); await authMiddleware({ cookies: {} }, res, () => { throw Error('Must not authorize'); }); assert.equal(res.statusCode, 401);
    });
    await check('Logout blacklists the session and clears its cookie', async () => {
        let invalidated; tokenBlackListModel.create = async data => { invalidated = data.token; };
        const res = response(); await logoutUserController({ cookies: { token: sessionToken } }, res); assert.equal(res.statusCode, 200); assert.equal(invalidated, sessionToken); assert.equal(res.cleared[0][0], 'token');
        tokenBlackListModel.findOne = async () => ({ token: sessionToken });
        const rejected = response(); await authMiddleware({ cookies: { token: sessionToken } }, rejected, () => { throw Error('Must reject logged out token'); }); assert.equal(rejected.statusCode, 401);
    });
    console.log(count + ' password authentication checks passed; no database connection or writes.');
})().catch(error => { console.error(error); process.exitCode = 1; });
