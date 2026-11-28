(() => {
  'use strict';

  const sessionKey = 'em-recipes:pizza-session';
  const adminKey = 'mikes-recipes:admin-session';
  const adminCheck = 'https://mikes-recipes-import.prince-of-turbo.workers.dev/admin/recipes.json';
  const start = document.querySelector('.session-start');
  const startStatus = document.querySelector('.session-start-status');
  const openList = document.querySelector('.session-list');
  const dialog = document.querySelector('.order-dialog');
  const list = dialog.querySelector('.session-orders');
  const empty = dialog.querySelector('.session-empty');
  const listStatus = dialog.querySelector('.session-status');
  const pizzas = new Map(Array.from(document.querySelectorAll('.order li'), entry => [
    entry.id, entry.querySelector('h2').textContent.trim()
  ]));
  let admin = false;

  function readSession() {
    try {
      const value = JSON.parse(localStorage.getItem(sessionKey));
      return Array.isArray(value?.orders) ? value.orders.filter(id => pizzas.has(id)) : null;
    } catch {
      return null;
    }
  }

  function saveSession(orders, status) {
    try {
      localStorage.setItem(sessionKey, JSON.stringify({ orders }));
    } catch {
      status.textContent = 'Die Liste konnte auf diesem Gerät nicht gespeichert werden.';
      return false;
    }
    render();
    return true;
  }

  async function hasAdminSession() {
    try {
      const token = sessionStorage.getItem(adminKey);
      if (!token) return false;
      const response = await fetch(adminCheck, {
        cache: 'no-store',
        credentials: 'omit',
        headers: { Authorization: 'Bearer ' + token },
        signal: AbortSignal.timeout(10000)
      });
      return response.ok && token === sessionStorage.getItem(adminKey);
    } catch {
      return false;
    }
  }

  function render() {
    const orders = readSession();
    const active = orders !== null;
    document.body.classList.toggle('pizza-session-active', active);
    start.hidden = !admin || active;
    openList.hidden = !active;
    openList.querySelector('span').textContent = orders?.length ?? 0;
    if (!active && dialog.open) dialog.close();
    if (!dialog.open) return;
    list.replaceChildren();
    empty.hidden = orders.length !== 0;
    orders.forEach((id, index) => {
      const row = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = pizzas.get(id);
      const remove = document.createElement('button');
      remove.className = 'session-action';
      remove.type = 'button';
      remove.textContent = 'Löschen';
      remove.setAttribute('aria-label', label.textContent + ' löschen');
      remove.addEventListener('click', () => {
        const current = readSession();
        if (current?.[index] !== id) {
          render();
          return;
        }
        current.splice(index, 1);
        if (!saveSession(current, listStatus)) return;
        listStatus.textContent = label.textContent + ' wurde entfernt.';
        (list.querySelectorAll('button')[Math.min(index, current.length - 1)] ??
          dialog.querySelector('form button')).focus();
      });
      row.append(label, remove);
      list.append(row);
    });
  }

  for (const [id, name] of pizzas) {
    const description = document.getElementById(id).querySelector('.description');
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'session-action session-order-button';
    add.textContent = 'Pizza zur Liste';
    add.setAttribute('aria-label', name + ' zur Bestellliste hinzufügen');
    const status = document.createElement('p');
    status.className = 'session-status';
    status.setAttribute('role', 'status');
    add.addEventListener('click', () => {
      const orders = readSession();
      if (orders === null) return;
      orders.push(id);
      if (saveSession(orders, status)) status.textContent = name + ' hinzugefügt. Jetzt ' + orders.length + ' auf der Liste.';
    });
    description.append(add, status);
  }

  start.addEventListener('click', async () => {
    start.disabled = true;
    startStatus.textContent = '';
    try {
      admin = await hasAdminSession();
      if (!admin) {
        startStatus.textContent = 'Bitte melde dich erneut auf der Rezeptseite als Admin an.';
        render();
        return;
      }
      if (readSession() !== null || saveSession([], startStatus)) document.querySelector('.discover').click();
    } finally {
      start.disabled = false;
    }
  });

  openList.addEventListener('click', () => {
    if (readSession() === null) return;
    listStatus.textContent = '';
    dialog.showModal();
    render();
  });
  addEventListener('storage', event => {
    if (event.key === sessionKey || event.key === null) render();
  });
  async function refreshAdmin() {
    admin = await hasAdminSession();
    render();
  }
  addEventListener('pageshow', refreshAdmin);
  render();
})();
