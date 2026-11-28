// jsdom does not implement the native dialog methods or their focus behavior.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '')
  this.querySelector<HTMLElement>('input, select')?.focus()
}

HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open')
}
