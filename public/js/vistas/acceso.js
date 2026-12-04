/**
 * SPA MéritoDocente · Registro, inicio y cierre de sesión.
 *
 * Archivo clásico (sin módulos ES ni bundler) cargado por indexInicial.html
 * en el orden declarado. Conserva el código original de la Etapa 1.
 * Ver docs/arquitectura-frontend.md.
 */
    /* ============================================================
       REGISTRO
    ============================================================ */
    window.handleRegister = async function (event) {
      event.preventDefault();

      const nombre = document.getElementById('nombre').value.trim();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const celular = document.getElementById('celular').value.trim();
      const departamento = document.getElementById('departamento').value;

      if (!nombre || !email || !password || !celular || !departamento) {
        alert('Por favor, completa todos los campos.');
        return;
      }

      if (!email.includes('@') || !email.includes('.')) {
        alert('Ingresa un correo electrónico válido.');
        return;
      }

      const celularLimpio = celular.replace(/\D/g, '');
      if (celularLimpio.length < 10) {
        alert('Ingresa un número de celular válido (mínimo 10 dígitos).');
        return;
      }

      if (password.length < 8) {
        alert('La contraseña debe tener al menos 8 caracteres.');
        return;
      }

      const submitBtn = document.querySelector('#registroForm button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      try {
        const data = await apiFetch('/auth/register', {
          method: 'POST',
          body: { nombre, email, password, telefono: celularLimpio, departamento }
        });

        saveSession(data.token, data.user);
        await loadCourseMap();
        await syncProgressFromApi();

        document.getElementById('registroForm').reset();
        updateNavbar();
        trackEvent('registro', { fuente: 'landing' });
        localStorage.setItem('merito_wtp_prompt', '1');
        sessionStorage.setItem('merito_reg_confirm', JSON.stringify({ nombre: nombre.split(' ')[0], email: data.user?.email || email, id: data.user?.id || null, at: new Date().toISOString() }));

        showView('dashboard');
      } catch (err) {
        if (err.status) {
          alert(`No pudimos crear tu cuenta: ${err.message}`);
        } else {
          // Sin conexión con la API: modo local para no bloquear la demostración.
          state.user = { nombre, email, celular: celularLimpio, departamento };
          state.apiOnline = false;
          saveState();

          document.getElementById('registroForm').reset();
          updateNavbar();

          alert(`¡Felicidades ${nombre.split(' ')[0]}! 🎉\n\nNo pudimos conectar con el servidor (${API_BASE}). Tu progreso se guardará solo en este dispositivo.`);

          showView('dashboard');
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    };

    /* ============================================================
       INICIO DE SESIÓN
    ============================================================ */
    window.openLogin = function () {
      const errorBox = document.getElementById('loginError');
      if (errorBox) errorBox.style.display = 'none';

      document.getElementById('loginForm').reset();
      modalReturnFocus = document.activeElement;
      const modal = document.getElementById('loginModal');
      modal.classList.add('show');
      window.getComputedStyle(modal).visibility;
      document.getElementById('loginEmail').focus();
    };

    window.closeLogin = function () {
      document.getElementById('loginModal').classList.remove('show');
      restoreModalFocus();
    };

    window.handleLogin = async function (event) {
      event.preventDefault();

      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;
      const errorBox = document.getElementById('loginError');
      const submitBtn = document.getElementById('loginSubmit');

      if (!email || !password) return;

      errorBox.style.display = 'none';
      submitBtn.disabled = true;

      try {
        const data = await apiFetch('/auth/login', {
          method: 'POST',
          body: { email, password }
        });

        saveSession(data.token, data.user);
        await loadCourseMap();
        await syncProgressFromApi();

        closeLogin();
        updateNavbar();
        trackEvent('login', { fuente: 'landing' });
        showView('dashboard');
      } catch (err) {
        errorBox.textContent = err.status
          ? err.message
          : `No pudimos conectar con el servidor (${API_BASE}). Verifica tu conexión.`;
        errorBox.style.display = 'block';
      } finally {
        submitBtn.disabled = false;
      }
    };

    window.logout = function () {
      if (confirm('¿Cerrar sesión? Tu progreso queda guardado en tu cuenta.')) {
        clearSession();
        MODULES.forEach(m => {
          state.progress[m.id] = { lessonsDone: [], completed: false, badge: false };
        });
        state.currentLesson = null;
        saveState();
        updateNavbar();
        showView('landing');
      }
    };

    /* ============================================================
       LISTA DE ESPERA / PILOTO
    ============================================================ */
    window.handlePilotLead = async function (event) {
      event.preventDefault();
      const status = document.getElementById('pilotLeadStatus');
      const btn = event.target.querySelector('button[type="submit"]');
      const nombre = document.getElementById('leadNombre').value.trim();
      const email = document.getElementById('leadEmail').value.trim();
      const telefono = document.getElementById('leadTelefono').value.trim();
      const interes = document.getElementById('leadInteres').value;
      const rango_precio = document.getElementById('leadPrecio').value;
      const rol = document.getElementById('leadRol').value.trim();
      const consentimiento = document.getElementById('leadConsent').checked;

      if (!nombre || !email || !consentimiento) {
        status.textContent = 'Completa nombre, correo y consentimiento.';
        status.className = 'pilot-lead-status is-error';
        return;
      }

      btn.disabled = true;
      status.textContent = 'Enviando...';
      status.className = 'pilot-lead-status';
      try {
        const res = await apiFetch('/pilot/leads', {
          method: 'POST',
          body: { nombre, email, telefono, interes, rango_precio, rol, consentimiento, fuente: 'landing_piloto' }
        });
        trackEvent('lead_piloto', { interes, rango_precio: rango_precio || null });
        event.target.reset();
        const leadId = res?.lead?.id ? ` #${res.lead.id}` : '';
        const when = res?.lead?.creado_en ? new Date(res.lead.creado_en).toLocaleString('es-CO') : new Date().toLocaleString('es-CO');
        status.innerHTML = `<i class="fas fa-check-circle"></i> <strong>Guardado correctamente.</strong> Registro${leadId} · ${when}. Te contactaremos por correo o WhatsApp.`;
        status.className = 'pilot-lead-status is-ok';
      } catch (err) {
        status.textContent = err.message || 'No pudimos registrar tu interés. Intenta de nuevo.';
        status.className = 'pilot-lead-status is-error';
      } finally {
        btn.disabled = false;
      }
    };



    /* ============================================================
       CHECKOUT / PAGO
    ============================================================ */
    window.openCheckout = function (plan = 'diciembre_completo') {
      const modal = document.getElementById('checkoutModal');
      if (!modal) return;
      document.getElementById('checkoutPlan').value = plan || 'diciembre_completo';
      const status = document.getElementById('checkoutStatus');
      const info = document.getElementById('checkoutPaymentInfo');
      if (status) { status.textContent = ''; status.className = 'pilot-lead-status'; }
      if (info) { info.innerHTML = ''; info.classList.add('hidden'); }
      const btn = document.getElementById('checkoutSubmitBtn');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-lock" aria-hidden="true"></i> Continuar al pago'; }
      if (state.user) {
        const n = document.getElementById('checkoutNombre');
        const e = document.getElementById('checkoutEmail');
        if (n && !n.value) n.value = state.user.nombre || '';
        if (e && !e.value) e.value = state.user.email || '';
      }
      modal.classList.add('show');
      trackEvent('clic_cta_piloto', { origen: 'checkout', plan });
    };

    window.closeCheckout = function () {
      const modal = document.getElementById('checkoutModal');
      if (modal) modal.classList.remove('show');
    };

    window.handleCheckout = async function (event) {
      event.preventDefault();
      const status = document.getElementById('checkoutStatus');
      const info = document.getElementById('checkoutPaymentInfo');
      const btn = document.getElementById('checkoutSubmitBtn');
      const nombre = document.getElementById('checkoutNombre').value.trim();
      const email = document.getElementById('checkoutEmail').value.trim();
      const telefono = document.getElementById('checkoutTelefono').value.trim();
      const metodo_pago = document.getElementById('checkoutMetodo').value;
      const plan = document.getElementById('checkoutPlan').value || 'diciembre_completo';
      if (!nombre || !email) {
        status.textContent = 'Completa nombre y correo.';
        status.className = 'pilot-lead-status is-error';
        return;
      }
      btn.disabled = true;
      status.textContent = 'Creando tu orden...';
      status.className = 'pilot-lead-status';
      info.innerHTML = ''; info.classList.add('hidden');
      try {
        const res = await apiFetch('/orders', { method: 'POST', body: { nombre, email, telefono, plan, metodo_pago } });
        trackEvent('lead_piloto', { interes: 'compra', plan, metodo_pago });
        const when = res?.order?.creado_en ? new Date(res.order.creado_en).toLocaleString('es-CO') : new Date().toLocaleString('es-CO');
        status.innerHTML = `<i class="fas fa-check-circle"></i> <strong>Guardado correctamente.</strong> Orden #${res.order.id} · ${when}. Completa el pago para activar tu acceso.`;
        status.className = 'pilot-lead-status is-ok';
        const p = res.payment || {};
        const links = [];
        if (p.link) links.push(`<a class="btn btn-primary btn-block" href="${p.link}" target="_blank" rel="noopener"><i class="fas fa-external-link-alt"></i> Pagar ahora</a>`);
        if (p.whatsapp) links.push(`<a class="btn btn-outline btn-block" href="${p.whatsapp}" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i> Enviar comprobante por WhatsApp</a>`);
        const manual = [];
        if (p.nequi) manual.push(`<li><strong>Nequi:</strong> ${p.nequi}</li>`);
        if (p.bancolombia) manual.push(`<li><strong>Bancolombia:</strong> ${p.bancolombia}</li>`);
        info.innerHTML = `<div class="checkout-payment-box"><p>${p.instrucciones || ''}</p>${manual.length ? `<ul>${manual.join('')}</ul>` : ''}<div class="checkout-payment-actions">${links.join('')}</div></div>`;
        info.classList.remove('hidden');
        btn.innerHTML = '<i class="fas fa-check"></i> Orden creada';
      } catch (err) {
        status.textContent = err.message || 'No pudimos crear la orden. Intenta de nuevo.';
        status.className = 'pilot-lead-status is-error';
        btn.disabled = false;
      }
    };

    window.handleVirtualClassInterest = async function (event) {
      event.preventDefault();
      const form = event.target;
      const status = form.querySelector('.pilot-lead-status');
      const btn = form.querySelector('button[type="submit"]');
      const nombre = form.querySelector('[name="nombre"]').value.trim();
      const email = form.querySelector('[name="email"]').value.trim();
      const telefono = (form.querySelector('[name="telefono"]')?.value || '').trim();
      if (!nombre || !email) {
        if (status) { status.textContent = 'Completa nombre y correo.'; status.className = 'pilot-lead-status is-error'; }
        return;
      }
      if (btn) btn.disabled = true;
      if (status) { status.textContent = 'Registrando...'; status.className = 'pilot-lead-status'; }
      try {
        const res = await apiFetch('/virtual-classes/interest', { method: 'POST', body: { nombre, email, telefono } });
        trackEvent('lead_piloto', { interes: 'clase_virtual' });
        form.reset();
        const ref = res?.id ? ` #${res.id}` : (res?.lead?.id ? ` #${res.lead.id}` : '');
        const when = new Date().toLocaleString('es-CO');
        if (status) { status.innerHTML = `<i class="fas fa-check-circle"></i> <strong>Guardado correctamente.</strong> Interés registrado${ref} · ${when}. Te avisaremos de la próxima clase.`; status.className = 'pilot-lead-status is-ok'; }
      } catch (err) {
        if (status) { status.textContent = err.message || 'No pudimos registrar tu interés.'; status.className = 'pilot-lead-status is-error'; }
      } finally {
        if (btn) btn.disabled = false;
      }
    };

    window.handleVirtualClassRegister = async function (event, el) {
      event.preventDefault();
      const form = event.target;
      const classId = el?.dataset?.classId || form.dataset.classId;
      const status = form.querySelector('.pilot-lead-status');
      const btn = form.querySelector('button[type="submit"]');
      const nombre = form.querySelector('[name="nombre"]').value.trim();
      const email = form.querySelector('[name="email"]').value.trim();
      const telefono = (form.querySelector('[name="telefono"]')?.value || '').trim();
      if (!nombre || !email) {
        if (status) { status.textContent = 'Completa nombre y correo.'; status.className = 'pilot-lead-status is-error'; }
        return;
      }
      if (btn) btn.disabled = true;
      if (status) { status.textContent = 'Registrando...'; status.className = 'pilot-lead-status'; }
      try {
        const res = await apiFetch(`/virtual-classes/${classId}/register`, { method: 'POST', body: { nombre, email, telefono } });
        trackEvent('lead_piloto', { interes: 'clase_virtual', classId });
        form.reset();
        const ref = res?.registration?.id ? ` #${res.registration.id}` : (res?.id ? ` #${res.id}` : '');
        const when = new Date().toLocaleString('es-CO');
        if (status) { status.innerHTML = `<i class="fas fa-check-circle"></i> <strong>Guardado correctamente.</strong> Inscripción${ref} · ${when}. Te contactaremos con el enlace de la clase.`; status.className = 'pilot-lead-status is-ok'; }
      } catch (err) {
        if (status) { status.textContent = err.message || 'No pudimos registrar tu inscripción.'; status.className = 'pilot-lead-status is-error'; }
      } finally {
        if (btn) btn.disabled = false;
      }
    };
