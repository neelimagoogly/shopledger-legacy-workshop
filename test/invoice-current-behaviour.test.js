var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

test('invoice uses the same HSN slab and totals as order pricing', function () {
  var items = [{ id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 100, qty: 2 }];
  var orderTotals = pricing.computeTotals(items, '');
  var order = {
    id: 1001,
    date: '2026-11-29',
    items: items,
    subtotal: orderTotals.subtotal,
    discount: orderTotals.discount,
    tax: orderTotals.tax,
    total: orderTotals.total
  };
  var invoiceFigures = invoice.computeInvoiceFigures(order);

  assert.equal(orderTotals.tax, 10);
  assert.equal(orderTotals.total, 210);
  assert.equal(invoiceFigures.rows[0].gstPercent, 5);
  assert.equal(invoiceFigures.tax, 10);
  assert.equal(invoiceFigures.cgst, 5);
  assert.equal(invoiceFigures.sgst, 5);
  assert.equal(invoiceFigures.total, 210);
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
});

test('invoice reads a fractional gstRate the same way as order pricing', function () {
  var order = {
    items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1, gstRate: 0.05 }],
    total: 105
  };
  var figures = invoice.computeInvoiceFigures(order);

  assert.equal(pricing.computeTotals(order.items, '').tax, 5);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.tax, 5);
  assert.equal(figures.total, 105);
});

test('invoice percentage coupon matches the order discount and tax', function () {
  var items = [{ name: 'Item', hsn: '0902', price: 1000, qty: 1 }];
  var orderTotals = pricing.computeTotals(items, 'SAVE10');
  var order = {
    id: 1002,
    items: items,
    coupon: 'SAVE10',
    subtotal: orderTotals.subtotal,
    discount: orderTotals.discount,
    tax: orderTotals.tax,
    total: orderTotals.total
  };
  var figures = invoice.computeInvoiceFigures(order);

  assert.equal(orderTotals.discount, 100);
  assert.equal(orderTotals.tax, 162);
  assert.equal(orderTotals.total, 1062);
  assert.equal(figures.discount, 100);
  assert.equal(figures.tax, 162);
  assert.equal(figures.total, 1062);
  assert.equal(reports.getGstReconciliation({ orders: [order] }).rows[0].matched, true);
});

test('invoice figures match order pricing for HSN slabs and coupons', function () {
  var items = [{ id: 2, name: 'Rice', sku: 'RICE', hsn: '1006', price: 1000, qty: 1 }];
  var orderTotals = pricing.computeTotals(items, 'WELCOME');
  var order = {
    id: 1003,
    items: items,
    coupon: 'WELCOME',
    subtotal: orderTotals.subtotal,
    discount: orderTotals.discount,
    tax: orderTotals.tax,
    total: orderTotals.total
  };

  assert.deepEqual(invoice.computeInvoiceFigures(order), {
    subtotal: orderTotals.subtotal,
    discount: orderTotals.discount,
    tax: orderTotals.tax,
    cgst: orderTotals.cgst,
    sgst: orderTotals.sgst,
    total: orderTotals.total,
    rows: [{
      name: 'Rice',
      sku: 'RICE',
      hsn: '1006',
      qty: 1,
      price: 1000,
      gstPercent: 5,
      line: 1000,
      lineTax: 47.5
    }]
  });
});
