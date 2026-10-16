import app from "./src/app";
import dotenv from "dotenv";
import { connectToDB } from "./src/database/db";

dotenv.config();

const port = Number(process.env.PORT || 3000);
const host = process.env.API_HOST || (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a number between 1 and 65535");
}

const server = app.listen(port, host, () => {
    console.log("Backend API listening at http://" + host + ":" + port);
});
server.on("error", (error: NodeJS.ErrnoException) => {
    console.error(error.code === "EADDRINUSE"
        ? "Port " + port + " is already in use. Stop the existing backend before restarting."
        : "Backend HTTP server failed to start: " + error.message);
    process.exit(1);
});
connectToDB();
