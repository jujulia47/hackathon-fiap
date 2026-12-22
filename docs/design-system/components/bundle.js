/* @ds-bundle: {"format":4,"namespace":"MapaAntigo","components":[]} */
window.MapaAntigo = {
  /* Alterna aria-pressed / aria-checked num botão (chips, dias, alternador). */
  toggle: function (el, attr) {
    var a = attr || (el.hasAttribute('aria-checked') ? 'aria-checked' : 'aria-pressed');
    el.setAttribute(a, el.getAttribute(a) === 'true' ? 'false' : 'true');
  }
};
