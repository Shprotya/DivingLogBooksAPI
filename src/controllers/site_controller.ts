import { Request, Response } from 'express';
import { SiteService } from '../services/site_service';
import { asString } from '../utils/request_helpers';

const siteService = new SiteService();

// Controllers only read the request, call the service and send the success response.
// No try/catch: Express 5 passes any thrown error (NotFoundError, ConflictError, ...)
// to the global errorHandler.
export class SiteController {
    /**
     * @openapi
     * /sites:
     *   get:
     *     summary: Get all dive sites
     *     tags: [Sites]
     *     security:
     *       - bearerAuth: []
     *     parameters:
     *       - in: query
     *         name: siteType
     *         schema:
     *           type: string
     *           enum: [reef, wreck, wall, shore, cave]
     *       - in: query
     *         name: difficulty
     *         schema:
     *           type: string
     *           enum: [beginner, intermediate, advanced]
     *       - in: query
     *         name: country
     *         description: Case-insensitive exact match
     *         schema:
     *           type: string
     *       - in: query
     *         name: sort
     *         description: Field to sort by (name, country, maxDepth). Prefix with - for descending.
     *         schema:
     *           type: string
     *           example: -maxDepth
     *     responses:
     *       200:
     *         description: List of dive sites
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 $ref: '#/components/schemas/Site'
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
    getAllSites = async (req: Request, res: Response) => {
        const sites = await siteService.getAllSites({
            siteType: asString(req.query.siteType),
            difficulty: asString(req.query.difficulty),
            country: asString(req.query.country),
            sort: asString(req.query.sort),
        });
        res.status(200).json(sites);
    };

    /**
     * @openapi
     * /sites/{id}:
     *   get:
     *     summary: Get a dive site by id
     *     tags: [Sites]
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
     *         description: The dive site
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Site'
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
    getSiteById = async (req: Request<{ id: string }>, res: Response) => {
        const site = await siteService.getSiteById(req.params.id);
        res.status(200).json(site);
    };

    /**
     * @openapi
     * /sites:
     *   post:
     *     summary: Create a dive site
     *     tags: [Sites]
     *     security:
     *       - bearerAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/CreateSiteInput'
     *     responses:
     *       201:
     *         description: Site created
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Site'
     *       400:
     *         description: Validation failed
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/ValidationErrorResponse'
     *       409:
     *         description: A site with this name already exists in this country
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
    createSite = async (req: Request, res: Response) => {
        const site = await siteService.createSite(req.body);
        res.status(201).json(site);
    };

    /**
     * @openapi
     * /sites/{id}:
     *   put:
     *     summary: Replace a dive site
     *     tags: [Sites]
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
     *             $ref: '#/components/schemas/CreateSiteInput'
     *     responses:
     *       200:
     *         description: Site updated
     *         content:
     *           application/json:
     *             schema:
     *               $ref: '#/components/schemas/Site'
     *       400:
     *         description: Invalid id format or validation failed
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
     *       409:
     *         description: A site with this name already exists in this country, or the new max depth is shallower than a dive logged here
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
    updateSite = async (req: Request<{ id: string }>, res: Response) => {
        const site = await siteService.updateSite(req.params.id, req.body);
        res.status(200).json(site);
    };

    /**
     * @openapi
     * /sites/{id}:
     *   delete:
     *     summary: Delete a dive site
     *     tags: [Sites]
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
     *         description: Site deleted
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
     *       409:
     *         description: Site still has dives logged at it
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
    deleteSite = async (req: Request<{ id: string }>, res: Response) => {
        await siteService.deleteSite(req.params.id);
        res.status(204).send();
    };
}