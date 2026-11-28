var test = require('node:test');
var assert = require('node:assert/strict');

var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

test('invoice uses the billed HSN rate and post-discount taxable value', function () {
  var items = [{ id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 }];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var figures = invoice.computeInvoiceFigures({ coupon: 'SAVE10', items: items });

  assert.equal(figures.subtotal, billed.subtotal);
  assert.equal(figures.discount, billed.discount);
  assert.equal(figures.tax, billed.tax);
  assert.equal(figures.cgst, billed.cgst);
  assert.equal(figures.sgst, billed.sgst);
  assert.equal(figures.total, billed.total);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.rows[0].lineTax, 28.8);
});

test('invoice applies the billed coupon cap and minimum-order rule', function () {
  var cappedItems = [{ id: 2, name: 'Bulk goods', price: 3000, qty: 1, gstRate: 0 }];
  var cappedBilled = pricing.computeTotals(cappedItems, 'WHOLESALE15');
  var cappedFigures = invoice.computeInvoiceFigures({ coupon: 'WHOLESALE15', items: cappedItems });
  var smallItems = [{ id: 3, name: 'Small item', price: 20, qty: 1, gstRate: 0 }];
  var smallFigures = invoice.computeInvoiceFigures({ coupon: 'FLAT50', items: smallItems });

  assert.equal(cappedFigures.discount, 400);
  assert.equal(cappedFigures.discount, cappedBilled.discount);
  assert.equal(cappedFigures.total, cappedBilled.total);
  assert.equal(smallFigures.discount, 0);
  assert.equal(smallFigures.total, 20);
});

test('GST reconciliation matches the order ledger after invoice calculations are aligned', function () {
  var items = [{ id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 }];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var result = reports.getGstReconciliation({
    orders: [{
      id: 1001,
      date: '2021-11-01',
      customer: 'In-memory customer',
      coupon: 'SAVE10',
      items: items,
      subtotal: billed.subtotal,
      discount: billed.discount,
      tax: billed.tax,
      total: billed.total
    }]
  });

  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.equal(result.rows[0].matched, true);
  assert.equal(result.rows[0].invoiceTax, billed.tax);
  assert.equal(result.rows[0].invoiceTotal, billed.total);
});
