// jsdom does not implement the native dialog methods or their focus behavior.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '')
  this.querySelector<HTMLElement>(
    'input:not([type="radio"]), input[type="radio"]:checked, select',
  )?.focus()
}

HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open')
}
