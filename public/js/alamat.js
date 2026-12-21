/* Alamat pengiriman (CRUD) + pengaturan akun (nama, WhatsApp, kata sandi). Validasi sebenarnya dijaga RLS di database. */
(function () {
  const { esc } = BVCat;
  const $ = (id) => document.getElementById(id);
  let list = [], editId = null;
  const toast = (m) => { const t = $('pgToast'); $('pgToastText').textContent = m; t.classList.remove('hidden'); t.classList.add('flex'); setTimeout(() => { t.classList.add('hidden'); t.classList.remove('flex'); }, 3000); };
  const showErr = (id, msg) => { const e = $(id); e.textContent = msg || ''; e.classList.toggle('hidden', !msg); };

  function render() {
    $('adList').innerHTML = list.length ? list.map((a) => `<div class="ad-card bg-surface-container-lowest border ${a.is_primary ? 'border-primary' : 'border-outline-variant'} rounded-xl p-space-md flex flex-col md:flex-row md:items-start justify-between gap-space-sm" data-id="${a.id}">
  <div class="flex flex-col gap-1 min-w-0"><div class="flex items-center gap-2 flex-wrap"><span class="font-title-md text-title-md text-primary font-bold">${esc(a.label)}</span>${a.is_primary ? '<span class="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-sm text-label-sm font-bold">Alamat Utama</span>' : ''}</div>
  <p class="font-body-sm text-body-sm text-on-surface-variant">Penerima: ${esc(a.recipient)}</p><p class="font-body-md text-body-md text-on-surface">${esc(a.full_address)}</p>
  <p class="font-body-sm text-body-sm text-outline">${esc(a.phone)}${a.note ? ' • Catatan: ' + esc(a.note) : ''}</p></div>
  <div class="flex md:flex-col items-start gap-2 shrink-0 font-label-md text-label-md"><button class="ad-edit text-primary hover:underline" type="button">Ubah</button><button class="ad-del text-error hover:underline" type="button">Hapus</button>${a.is_primary ? '' : '<button class="ad-primary text-secondary hover:underline" type="button">Jadikan Utama</button>'}</div></div>`).join('')
      : '<div class="bg-surface-container rounded-xl p-space-md text-on-surface-variant">Belum ada alamat. Tambahkan alamat pertamamu.</div>';
  }
  async function load() {
    const { data, error } = await sb.from('addresses').select('*').order('is_primary', { ascending: false }).order('id');
    if (error) return toast(BV.errorMsg(error));
    list = data; render();
  }
  function openForm(a) {
    editId = a ? a.id : null;
    $('adFormTitle').textContent = a ? 'Ubah Alamat' : 'Alamat Baru';
    $('adLabel').value = a ? a.label : ''; $('adRecipient').value = a ? a.recipient : (BV.me ? BV.me.name : '');
    $('adPhone').value = a ? a.phone : (BV.me && BV.me.phone) || ''; $('adNote').value = a ? a.note || '' : '';
    $('adFull').value = a ? a.full_address : ''; $('adPrimary').checked = a ? a.is_primary : false;
    showErr('adError'); $('adForm').classList.remove('hidden'); $('adLabel').focus();
  }

  $('adAdd').addEventListener('click', () => openForm(null));
  $('adCancel').addEventListener('click', () => $('adForm').classList.add('hidden'));
  $('adForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const row = { label: $('adLabel').value.trim(), recipient: $('adRecipient').value.trim(), phone: $('adPhone').value.trim(), full_address: $('adFull').value.trim(), note: $('adNote').value.trim() || null, is_primary: $('adPrimary').checked };
    if (!row.label || !row.recipient || !row.phone || !row.full_address) return showErr('adError', 'Label, nama penerima, telepon, dan alamat lengkap wajib diisi.');
    const { error } = editId ? await sb.from('addresses').update(row).eq('id', editId) : await sb.from('addresses').insert(row);
    if (error) return showErr('adError', BV.errorMsg(error));
    $('adForm').classList.add('hidden'); toast('Alamat disimpan.'); load();
  });
  $('adList').addEventListener('click', async (e) => {
    const card = e.target.closest('.ad-card'); if (!card) return;
    const a = list.find((x) => x.id === Number(card.dataset.id));
    if (e.target.closest('.ad-edit')) return openForm(a);
    if (e.target.closest('.ad-primary')) { const { error } = await sb.from('addresses').update({ is_primary: true }).eq('id', a.id); if (error) return toast(BV.errorMsg(error)); toast('Alamat utama diganti.'); return load(); }
    if (e.target.closest('.ad-del')) {
      if (!confirm(`Hapus alamat "${a.label}"?`)) return;
      const { error } = await sb.from('addresses').delete().eq('id', a.id); if (error) return toast(BV.errorMsg(error));
      toast('Alamat dihapus.'); load();
    }
  });

  $('pfForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const full_name = $('pfName').value.trim(), phone = $('pfPhone').value.trim() || null;
    if (!full_name) return showErr('pfError', 'Nama lengkap wajib diisi.');
    const { error } = await sb.from('profiles').update({ full_name, phone }).eq('id', BV.me.id);
    if (error) return showErr('pfError', BV.errorMsg(error));
    showErr('pfError'); toast('Perubahan disimpan.'); BV.hydrate();
  });
  $('pwForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = $('pwNew').value, b = $('pwConfirm').value;
    if (a.length < 8) return showErr('pwError', 'Kata sandi baru minimal 8 karakter.');
    if (a !== b) return showErr('pwError', 'Konfirmasi kata sandi tidak sama.');
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) return showErr('pwError', BV.errorMsg(error));
    showErr('pwError'); $('pwNew').value = $('pwConfirm').value = ''; toast('Kata sandi diubah.');
  });

  document.addEventListener('bv:ready', () => { $('pfName').value = BV.me.name; $('pfPhone').value = BV.me.phone || ''; $('pfEmail').value = BV.me.email; });
  load();
})();
