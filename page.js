// Wires any calculator form to CarCalc[form.dataset.fn]. Labels live in the page, so EN and ES share this file.
(function () {
  var form = document.getElementById('calc');
  var out = document.getElementById('out');
  var err = document.getElementById('err');
  var money = new Intl.NumberFormat(document.documentElement.lang === 'es' ? 'es-US' : 'en-US', { style: 'currency', currency: 'USD' });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var input = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (el.name) input[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    });
    try {
      var d = CarCalc[form.dataset.fn](input);
      Array.prototype.forEach.call(out.querySelectorAll('[data-out]'), function (el) {
        el.textContent = money.format(d[el.dataset.out]);
      });
      var fl = document.getElementById('flags');
      if (fl && d.flags) {
        var msgs = JSON.parse(fl.dataset.msgs);
        fl.textContent = '';
        d.flags.forEach(function (c) {
          var li = document.createElement('li');
          li.textContent = msgs[c];
          fl.appendChild(li);
        });
      }
      out.hidden = false;
      if (out.scrollIntoView) out.scrollIntoView({ behavior: 'smooth', block: 'start' });
      err.textContent = '';
    } catch (x) {
      out.hidden = true;
      err.textContent = form.dataset.err + ' (' + x.message + ')';
    }
  });
})();
