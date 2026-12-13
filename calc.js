// Car deal math. No dependencies. Works in the browser and in Node (for tests).
(function (root) {
  function num(name, v, min, max) {
    var n = Number(v);
    if (v === '' || v === null || v === undefined || !isFinite(n)) throw new Error(name + ': not a number');
    if (n < min || n > max) throw new Error(name + ': must be between ' + min + ' and ' + max);
    return n;
  }

  function deal(input) {
    var price = num('price', input.price, 0, 10000000);
    var fees = num('fees', input.fees || 0, 0, 1000000);
    var taxRate = num('taxRate', input.taxRate || 0, 0, 30);
    var trade = num('trade', input.trade || 0, 0, 10000000);
    var payoff = num('payoff', input.payoff || 0, 0, 10000000);
    var down = num('down', input.down || 0, 0, 10000000);
    var apr = num('apr', input.apr || 0, 0, 100);
    var months = num('months', input.months, 1, 120);
    if (months !== Math.floor(months)) throw new Error('months: must be a whole number');

    var taxable = Math.max(0, price - (input.tradeTaxCredit ? trade : 0));
    var tax = taxable * taxRate / 100;
    var outTheDoor = price + fees + tax;
    var financed = Math.max(0, outTheDoor - down - trade + payoff);
    var r = apr / 1200;
    var payment = r === 0 ? financed / months : financed * r / (1 - Math.pow(1 + r, -months));
    return {
      tax: round(tax),
      outTheDoor: round(outTheDoor),
      financed: round(financed),
      payment: round(payment),
      totalInterest: round(payment * months - financed)
    };
  }

  // Highest vehicle price that fits a monthly budget, using the same rules as deal().
  function afford(input) {
    var budget = num('budget', input.budget, 0, 1000000);
    var fees = num('fees', input.fees || 0, 0, 1000000);
    var t = num('taxRate', input.taxRate || 0, 0, 30) / 100;
    var trade = num('trade', input.trade || 0, 0, 10000000);
    var payoff = num('payoff', input.payoff || 0, 0, 10000000);
    var down = num('down', input.down || 0, 0, 10000000);
    var apr = num('apr', input.apr || 0, 0, 100);
    var months = num('months', input.months, 1, 120);
    if (months !== Math.floor(months)) throw new Error('months: must be a whole number');
    var r = apr / 1200;
    var maxFinanced = r === 0 ? budget * months : budget * (1 - Math.pow(1 + r, -months)) / r;
    var credit = input.tradeTaxCredit ? trade : 0;
    // price*(1+t) - t*credit + fees - down - trade + payoff = maxFinanced (when price >= credit)
    var price = (maxFinanced - fees + down + trade - payoff + t * credit) / (1 + t);
    if (price < credit) price = maxFinanced - fees + down + trade - payoff; // no tax owed below the credit
    price = Math.max(0, Math.floor(price * 100) / 100);
    var d = deal({ price: price, fees: fees, taxRate: t * 100, trade: trade, payoff: payoff,
                   down: down, apr: apr, months: months, tradeTaxCredit: input.tradeTaxCredit });
    return { maxPrice: price, outTheDoor: d.outTheDoor, financed: d.financed, payment: d.payment, totalInterest: d.totalInterest };
  }

  function round(x) { return Math.round(x * 100) / 100; }

  root.CarCalc = { deal: deal, afford: afford };
  if (typeof module !== 'undefined') module.exports = root.CarCalc;
})(typeof window !== 'undefined' ? window : globalThis);
