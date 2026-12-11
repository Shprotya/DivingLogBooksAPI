import express, { Application, Request, Response } from "express";
import { requestLogger } from "./middleware/request_logger";
import { swaggerSpec } from "./config/swagger";
import swaggerUi from "swagger-ui-express";
import siteRouter from "./routers/site_router";
import diveRouter from "./routers/dive_router";
import authRouter from "./routers/auth_router";
import { API_PREFIX, CLIENT_ORIGINS } from './config/env';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { errorHandler } from './middleware/error_handler';

export const app: Application = express();

app.use(requestLogger);
// credentials: true lets the browser send and receive cookies (the refresh token).
// Browsers refuse credentials with origin "*", so the origins must be listed exactly.
app.use(cors({ origin: CLIENT_ORIGINS, credentials: true }));
app.use(express.json());
// Reads the Cookie header into req.cookies (needed for the refresh token)
app.use(cookieParser());

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use(`${API_PREFIX}/auth`, authRouter);
app.use(`${API_PREFIX}/sites`, siteRouter);
app.use(`${API_PREFIX}/dives`, diveRouter);

app.get("/ping", (_req: Request, res: Response) => {
    res.json({ message: "Dive logbook API is running" });
});

// Must be registered last, after every route
app.use(errorHandler);
