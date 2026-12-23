import { asyncHandler } from '../utils/errors.js';
import {
  getFeaturedIndianSeries,
  getOttCategories,
  getSeasonDetails,
  getSeriesDetails,
  searchSeries,
} from '../services/seriesService.js';

export const spotlight = asyncHandler(async (req, res) => {
  const data = await getOttCategories();
  res.json({ success: true, data });
});

export const featuredIndian = asyncHandler(async (req, res) => {
  const data = await getFeaturedIndianSeries();
  res.json({ success: true, data });
});

export const search = asyncHandler(async (req, res) => {
  const data = await searchSeries(req.query.q || '', Number(req.query.page) || 1);
  res.json({ success: true, data });
});

export const details = asyncHandler(async (req, res) => {
  const data = await getSeriesDetails(req.params.tvId);
  res.json({ success: true, data });
});

export const season = asyncHandler(async (req, res) => {
  const data = await getSeasonDetails(req.params.tvId, req.params.seasonNumber);
  res.json({ success: true, data });
});
