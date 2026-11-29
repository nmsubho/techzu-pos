import httpStatus from 'http-status';
import catchAsync from '../shared/catchAsync';
import sendResponse from '../shared/sendResponse';
import validated from '../shared/validated';
import * as saleService from '../services/sale.service';
import { outletIdParams } from '../validators/outlet.validator';
import { createSaleBody, listSalesQuery, saleIdParams } from '../validators/sale.validator';

export const createSale = catchAsync(async (req, res) => {
    const { outletId } = validated(res, 'params', outletIdParams);
    const body = validated(res, 'body', createSaleBody);
    const { sale, replayed } = await saleService.createSale(outletId, body);
    sendResponse(res, {
        status: replayed ? httpStatus.OK : httpStatus.CREATED,
        message: replayed ? 'Sale already recorded' : 'Sale recorded',
        meta: { replayed },
        data: sale,
    });
});

export const listOutletSales = catchAsync(async (req, res) => {
    const { outletId } = validated(res, 'params', outletIdParams);
    const filter = validated(res, 'query', listSalesQuery);
    const { data, meta } = await saleService.listOutletSales(outletId, filter);
    sendResponse(res, { status: httpStatus.OK, data, meta });
});

export const getSale = catchAsync(async (req, res) => {
    const { saleId } = validated(res, 'params', saleIdParams);
    const data = await saleService.getSale(saleId);
    sendResponse(res, { status: httpStatus.OK, data });
});
