import { SortOrder } from 'mongoose';
import { SiteModel, ISite } from '../models/site_model';
import { DiveModel } from '../models/dive_model';
import { escapeRegex } from '../utils/request_helpers';
import { NotFoundError, ConflictError } from '../utils/apperrors';

// MongoDB error code 11000 means a unique index was broken (same name + country)
const isDuplicateKeyError = (error: unknown) =>
    typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;

const DUPLICATE_SITE = 'A site with this name already exists in this country';

// Query parameters the client can send to GET /sites
export interface SiteQuery {
    siteType?: string;
    difficulty?: string;
    country?: string;
    sort?: string;
}

// Only these fields can be used for sorting
const SORTABLE_FIELDS = ['name', 'country', 'maxDepth'];

export class SiteService {
    async getAllSites(query: SiteQuery) {
        const filter: Record<string, unknown> = {};

        if (query.siteType) filter.siteType = query.siteType;
        if (query.difficulty) filter.difficulty = query.difficulty;
        // Case-insensitive exact match, so "ireland" finds "Ireland"
        if (query.country) filter.country = new RegExp(`^${escapeRegex(query.country)}$`, 'i');

        // ?sort=maxDepth sorts ascending, ?sort=-maxDepth sorts descending
        let sort: Record<string, SortOrder> = { name: 1 };
        if (query.sort) {
            const field = query.sort.replace(/^-/, '');
            if (SORTABLE_FIELDS.includes(field)) {
                sort = { [field]: query.sort.startsWith('-') ? -1 : 1 };
            }
        }

        return SiteModel.find(filter).sort(sort);
    }

    async getSiteById(id: string) {
        const site = await SiteModel.findById(id);
        if (!site) throw new NotFoundError('Site');
        return site;
    }

    async createSite(data: ISite) {
        try {
            // "return await" (not just return) so a failed save is caught by this catch
            return await SiteModel.create(data);
        } catch (error) {
            if (isDuplicateKeyError(error)) throw new ConflictError(DUPLICATE_SITE);
            throw error; // anything else is unexpected: errorHandler sends a 500
        }
    }

    async updateSite(id: string, data: ISite) {
        try {
            const site = await SiteModel.findByIdAndUpdate(id, data, { new: true, runValidators: true });
            if (!site) throw new NotFoundError('Site');
            return site;
        } catch (error) {
            if (isDuplicateKeyError(error)) throw new ConflictError(DUPLICATE_SITE);
            throw error;
        }
    }

    async deleteSite(id: string) {
        const site = await SiteModel.findByIdAndDelete(id);
        if (!site) throw new NotFoundError('Site');
    }

    // True if at least one dive is logged at this site
    async hasDives(id: string) {
        return (await DiveModel.exists({ site: id })) !== null;
    }

    // The deepest dive logged at this site, or null if there are none
    async getDeepestDive(id: string) {
        return DiveModel.findOne({ site: id }).sort({ maxDepth: -1 });
    }
}