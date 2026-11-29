import httpStatus from 'http-status';
import catchAsync from '../shared/catchAsync';
import sendResponse from '../shared/sendResponse';
import validated from '../shared/validated';
import * as reportService from '../services/report.service';
import { revenueQuery, topItemsQuery } from '../validators/report.validator';

export const getRevenue = catchAsync(async (req, res) => {
    const filter = validated(res, 'query', revenueQuery);
    const { data, meta } = await reportService.getRevenueByOutlet(filter);
    sendResponse(res, { status: httpStatus.OK, data, meta });
});

export const getTopItems = catchAsync(async (req, res) => {
    const filter = validated(res, 'query', topItemsQuery);
    const { data, meta } = await reportService.getTopItemsByOutlet(filter);
    sendResponse(res, { status: httpStatus.OK, data, meta });
});
