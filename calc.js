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

  // Two loan offers for the same amount: monthly payment, total paid, and A minus B.
  function compare(input) {
    var amount = num('amount', input.amount, 0, 10000000);
    function offer(s) {
      var apr = num('apr' + s, input['apr' + s], 0, 100);
      var months = num('months' + s, input['months' + s], 1, 120);
      if (months !== Math.floor(months)) throw new Error('months' + s + ': must be a whole number');
      var payment = deal({ price: amount, apr: apr, months: months }).payment;
      return { payment: payment, total: round(payment * months) };
    }
    var a = offer('A'), b = offer('B');
    return { paymentA: a.payment, paymentB: b.payment, totalA: a.total, totalB: b.total, difference: round(a.total - b.total) };
  }

  // House hack: buy a 2-4 unit home, live in one unit, rent the others. Estimate only (no closing costs).
  function houseHack(input) {
    var price = num('price', input.price, 0, 10000000);
    var downPct = num('downPct', input.downPct, 0, 100);
    var rate = num('rate', input.rate, 0, 30);
    var years = num('years', input.years === undefined ? 30 : input.years, 1, 40);
    if (years !== Math.floor(years)) throw new Error('years: must be a whole number');
    var taxesYear = num('taxesYear', input.taxesYear || 0, 0, 1000000);
    var insuranceYear = num('insuranceYear', input.insuranceYear || 0, 0, 1000000);
    var hoaMonth = num('hoaMonth', input.hoaMonth || 0, 0, 100000);
    var rentOther = num('rentOther', input.rentOther || 0, 0, 1000000);
    var vacancyPct = num('vacancyPct', input.vacancyPct === undefined ? 5 : input.vacancyPct, 0, 100);
    var repairsPct = num('repairsPct', input.repairsPct === undefined ? 5 : input.repairsPct, 0, 100);
    var capexPct = num('capexPct', input.capexPct === undefined ? 5 : input.capexPct, 0, 100);
    var yourRentNow = num('yourRentNow', input.yourRentNow, 0, 1000000);

    var loan = price * (1 - downPct / 100);
    var r = rate / 1200, n = years * 12;
    var pi = r === 0 ? loan / n : loan * r / (1 - Math.pow(1 + r, -n));
    var rentCosts = rentOther * (vacancyPct + repairsPct + capexPct) / 100;
    var costs = pi + taxesYear / 12 + insuranceYear / 12 + hoaMonth + rentCosts;
    var net = costs - rentOther;
    return {
      mortgagePI: round(pi),
      totalCost: round(costs),
      netHousingCost: round(net),
      savingsVsRenting: round(yourRentNow - net),
      cashNeeded: round(price * downPct / 100)
    };
  }

  // Checks the deal sheet's payment against the loan math, and what add-ons and a higher rate cost.
  // bankApr is optional: when empty, the rate markup is 0 (the comparison rate is the dealer's apr).
  // payFreq: monthly (default), biweekly or weekly; quotedPayment and the result are per payment.
  // BHPH = buy-here-pay-here. 25.39% / 14.60%: Federal Reserve FEDS Note 2026-05-08 (averages, not a legal limit).
  var BHPH_APR = 25.39, SUBPRIME_APR = 14.6, PER_YEAR = { monthly: 12, biweekly: 26, weekly: 52 };

  function pmt(principal, apr, perYear, n) {
    var r = apr / 100 / perYear;
    return r === 0 ? principal / n : principal * r / (1 - Math.pow(1 + r, -n));
  }

  function checkDeal(input) {
    var amountFinanced = num('amountFinanced', input.amountFinanced, 0, 10000000);
    var apr = num('apr', input.apr || 0, 0, 100);
    var months = num('months', input.months, 1, 120);
    if (months !== Math.floor(months)) throw new Error('months: must be a whole number');
    var quotedPayment = num('quotedPayment', input.quotedPayment, 0, 1000000);
    var addOns = num('addOns', input.addOns || 0, 0, 1000000);
    var docFee = num('docFee', input.docFee || 0, 0, 100000);
    var hasBank = input.bankApr !== undefined && input.bankApr !== null && String(input.bankApr).trim() !== '';
    var bankApr = hasBank ? num('bankApr', input.bankApr, 0, 100) : apr;
    var freq = input.payFreq === undefined || input.payFreq === '' ? 'monthly' : input.payFreq;
    if (!PER_YEAR[freq]) throw new Error('payFreq: must be monthly, biweekly or weekly');
    var py = PER_YEAR[freq];
    var n = Math.round(months * py / 12);

    var correctPayment = round(pmt(amountFinanced, apr, py, n));
    var addOnsTotal = round(round(pmt(addOns, apr, py, n)) * n);
    var markup = 0;
    if (hasBank && bankApr < apr) {
      markup = round(pmt(amountFinanced, apr, py, n) * n - amountFinanced) -
               round(pmt(amountFinanced, bankApr, py, n) * n - amountFinanced);
    }
    var gap = round(quotedPayment - correctPayment);
    var flags = [];
    if (apr > BHPH_APR) flags.push('aprAboveBhph');
    else if (apr > SUBPRIME_APR) flags.push('aprAboveSubprime');
    if (input.gps) flags.push('gps');
    if (!input.reportsCredit) flags.push('noReportPromise');
    if (addOns > 0) flags.push('addOnsFinanced');
    return {
      correctPayment: correctPayment,
      paymentGap: gap,
      hiddenOverLoan: round(gap * n),
      totalOfPayments: round(quotedPayment * n),
      addOnsCost: addOnsTotal,
      rateMarkupCost: round(markup),
      docFee: round(docFee),
      payments: n,
      flags: flags
    };
  }

  function round(x) { return Math.round(x * 100) / 100; }

  root.CarCalc = { deal: deal, afford: afford, compare: compare, houseHack: houseHack, checkDeal: checkDeal };
  if (typeof module !== 'undefined') module.exports = root.CarCalc;
})(typeof window !== 'undefined' ? window : globalThis);
