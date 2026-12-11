import { Request, Response } from 'express';
import { DiveService } from '../services/dive_service';
import { asString } from '../utils/request_helpers';

const diveService = new DiveService();

// Controllers only read the request, call the service and send the success response.
// No try/catch: Express 5 passes any thrown error to the global errorHandler.
export class DiveController {
    /**
     * @openapi
     * /dives:
     *   get:
     *     summary: Get all dives
     *     tags: [Dives]
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: query
     *         name: site
     *         description: Only dives at this site id
     *         schema:
     *           type: string
     *       - in: query
     *         name: minDepth
     *         schema:
     *           type: number
     *       - in: query
     *         name: maxDepth
     *         schema:
     *           type: number
     *       - in: query
     *         name: from
     *         description: Earliest date, e.g. 2026-01-01
     *         schema:
     *           type: string
     *           format: date
     *       - in: query
     *         name: to
     *         description: Latest date, e.g. 2026-06-30. A date with no time includes the whole of that day.
     *         schema:
     *           type: string
     *           format: date
     *       - in: query
     *         name: sighting
     *         description: Dives where a sighting name contains this text, ignoring case
     *         schema:
     *           type: string
     *           example: seal
     *       - in: query
     *         name: minRating
     *         schema:
     *           type: integer
     *           minimum: 1
     *           maximum: 5
     *       - in: query
     *         name: sort
     *         description: Field to sort by (date, maxDepth, duration, rating). Prefix with - for descending. Default is -date.
     *         schema:
     *           type: string
     *           example: -maxDepth
     *     responses:
     *       200:
     *         description: List of dives, each with its site's name and country
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 $ref: '#/components/schemas/Dive'
     *       400:
     *         description: Invalid site id in the query (path ['query', 'site'])
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationErrorResponse'
     *       401:
     *         description: Missing, invalid or expired token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       500:
     *         description: Server error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    getAllDives = async (req: Request, res: Response) => {
        // ?site= has already been checked by validate(listDivesSchema) in the router
        const dives = await diveService.getAllDives({
            site: asString(req.query.site),
            minDepth: asString(req.query.minDepth),
            maxDepth: asString(req.query.maxDepth),
            from: asString(req.query.from),
            to: asString(req.query.to),
            sighting: asString(req.query.sighting),
            minRating: asString(req.query.minRating),
            sort: asString(req.query.sort),
        }, req.user!.sub);
        res.status(200).json(dives);
    };

    /**
     * @openapi
     * /dives/{id}:
     *   get:
     *     summary: Get a dive by id, with full site details
     *     tags: [Dives]
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: The dive. The site field contains the full site object.
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Dive'
     *       400:
     *         description: Invalid id format
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationErrorResponse'
     *       404:
     *         description: Dive not found
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       403:
     *         description: The dive belongs to another user
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       401:
     *         description: Missing, invalid or expired token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       500:
     *         description: Server error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    getDiveById = async (req: Request<{ id: string }>, res: Response) => {
        const dive = await diveService.getDiveById(req.params.id);
        res.status(200).json(dive);
    };

    /**
     * @openapi
     * /sites/{id}/dives:
     *   get:
     *     summary: Get all dives logged at one site, newest first
     *     tags: [Sites, Dives]
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: Dives at this site
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 $ref: '#/components/schemas/Dive'
     *       400:
     *         description: Invalid id format
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationErrorResponse'
     *       404:
     *         description: Site not found
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       401:
     *         description: Missing, invalid or expired token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       500:
     *         description: Server error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    getDivesBySite = async (req: Request<{ id: string }>, res: Response) => {
        const dives = await diveService.getDivesBySite(req.params.id, req.user!.sub);
        res.status(200).json(dives);
    };

    /**
     * @openapi
     * /dives:
     *   post:
     *     summary: Log a new dive
     *     tags: [Dives]
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/CreateDiveInput'
     *     responses:
     *       201:
     *         description: Dive created
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Dive'
     *       400:
     *         description: Validation failed, the site does not exist, or the dive is deeper than the site
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationErrorResponse'
     *       401:
     *         description: Missing, invalid or expired token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       500:
     *         description: Server error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    createDive = async (req: Request, res: Response) => {
        const dive = await diveService.createDive(req.body, req.user!.sub);
        res.status(201).json(dive);
    };

    /**
     * @openapi
     * /dives/{id}:
     *   put:
     *     summary: Replace a dive
     *     tags: [Dives]
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/CreateDiveInput'
     *     responses:
     *       200:
     *         description: Dive updated
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Dive'
     *       400:
     *         description: Invalid id, validation failed, the site does not exist, or the dive is deeper than the site
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationErrorResponse'
     *       404:
     *         description: Dive not found
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       403:
     *         description: The dive belongs to another user
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       401:
     *         description: Missing, invalid or expired token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       500:
     *         description: Server error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    updateDive = async (req: Request<{ id: string }>, res: Response) => {
        const dive = await diveService.updateDive(req.params.id, req.body);
        res.status(200).json(dive);
    };

    /**
     * @openapi
     * /dives/{id}:
     *   delete:
     *     summary: Delete a dive
     *     tags: [Dives]
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       204:
     *         description: Dive deleted
     *       400:
     *         description: Invalid id format
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationErrorResponse'
     *       404:
     *         description: Dive not found
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       403:
     *         description: The dive belongs to another user
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       401:
     *         description: Missing, invalid or expired token
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     *       500:
     *         description: Server error
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ErrorResponse'
     */
    deleteDive = async (req: Request<{ id: string }>, res: Response) => {
        await diveService.deleteDive(req.params.id);
        res.status(204).send();
    };
}