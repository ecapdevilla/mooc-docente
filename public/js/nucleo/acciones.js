/**
 * SPA MéritoDocente · Delegación de eventos de la interfaz.
 *
 * Archivo clásico (sin módulos ES ni bundler) cargado por indexInicial.html
 * después de las vistas y antes de principal.js.
 * Ver docs/arquitectura-frontend.md.
 *
 * La CSP se sirve con `script-src-attr 'none'`: el marcado no puede ejecutar
 * JavaScript desde atributos `on*`. Cada control declara su intención con el
 * atributo `data-action` y viaja con sus parámetros en atributos `data-*`.
 * Un único oyente en `document` resuelve la acción; nunca se evalúa texto del
 * marcado.
 */
    /* ============================================================
       ACCIONES DECLARATIVAS
    ============================================================ */

    /**
     * Convierte un atributo `data-*` en número o `null`.
     * Los identificadores ausentes viajan como cadena vacía y se normalizan a
     * `null`, que es el valor que esperan openModule/openLesson.
     */
    function accionNumero(valor) {
      if (valor === undefined || valor === null || valor === '') return null;
      const numero = Number(valor);
      return Number.isFinite(numero) ? numero : null;
    }

    /**
     * Registro de acciones. Cada entrada recibe el elemento que declaró la
     * acción y el evento original; los parámetros se leen de `dataset`.
     */
    const ACCIONES = Object.freeze({
      'show-view': (el) => showView(el.dataset.view),
      'open-admin-control': () => { if (typeof openAdminControl === 'function') openAdminControl(); else showView('admin-control'); },
      'admin-control-tab': (el) => { if (typeof adminControlTab === 'function') adminControlTab(el.dataset.tab); },
      'admin-control-refresh': () => { if (typeof adminControlRefresh === 'function') adminControlRefresh(); },
      'admin-lead-status': (el) => { if (typeof adminLeadStatusChange === 'function') adminLeadStatusChange(el.dataset.id, el.value); },
      'admin-lead-note': (el) => { if (typeof adminLeadNote === 'function') adminLeadNote(el.dataset.id); },
      'admin-lead-search': (el) => { if (typeof adminLeadSearch === 'function') adminLeadSearch(el.value); },
      'admin-lead-filter': (el) => { if (typeof adminLeadFilter === 'function') adminLeadFilter(el.value); },
      'admin-leads-export': () => { if (typeof adminLeadsExport === 'function') adminLeadsExport(); },
      'admin-order-search': (el) => { if (typeof adminOrderSearch === 'function') adminOrderSearch(el.value); },
      'admin-order-filter': (el) => { if (typeof adminOrderFilter === 'function') adminOrderFilter(el.value); },
      'admin-orders-export': () => { if (typeof adminOrdersExport === 'function') adminOrdersExport(); },
      'admin-user-search': (el) => { if (typeof adminUserSearch === 'function') adminUserSearch(el.value); },
      'admin-users-export': () => { if (typeof adminUsersExport === 'function') adminUsersExport(); },
      'admin-enr-search': (el) => { if (typeof adminEnrSearch === 'function') adminEnrSearch(el.value); },
      'admin-enrollments-export': () => { if (typeof adminEnrollmentsExport === 'function') adminEnrollmentsExport(); },
      'admin-audit-export': () => { if (typeof adminAuditExport === 'function') adminAuditExport(); },
      'admin-page': (el) => { if (typeof adminPageChange === 'function') adminPageChange(el.dataset.key, el.dataset.page); },
      'admin-lead-detail': (el) => { if (typeof adminLeadDetail === 'function') adminLeadDetail(el.dataset.id); },
      'admin-order-detail': (el) => { if (typeof adminOrderDetail === 'function') adminOrderDetail(el.dataset.id); },
      'close-admin-detail': () => { const m=document.getElementById('adminDetailModal'); if(m) m.classList.remove('show'); },
      'admin-order-paid': (el) => { if (typeof adminOrderMarkPaid === 'function') adminOrderMarkPaid(el.dataset.id); },
      'open-login': () => openLogin(),
      'close-login': () => closeLogin(),
      'logout': () => logout(),
      'open-register': () => {
        closeLogin();
        showView('landing');
      },
      'open-diagnostic': () => openDiagnosticQuiz(),
      'close-badge-modal': () => closeBadgeModal(),
      'handle-register': (el, event) => handleRegister(event),
      'handle-login': (el, event) => handleLogin(event),
      'handle-pilot-lead': (el, event) => handlePilotLead(event),
      'open-checkout': (el) => openCheckout(el?.dataset?.plan || 'diciembre_completo'),
      'close-checkout': () => closeCheckout(),
      'handle-checkout': (el, event) => handleCheckout(event),
      'register-virtual-class': (el, event) => handleVirtualClassRegister(event, el),
      'register-virtual-interest': (el, event) => handleVirtualClassInterest(event),
      'track-pilot-cta': (el) => {
        trackEvent('clic_cta_piloto', { origen: el.dataset.origen || 'cta' });
        const target = document.getElementById('piloto-lista');
        if (target && !target.closest('.hidden')) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          location.hash = '#/planes';
          setTimeout(() => {
            const t = document.getElementById('piloto-lista');
            if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 120);
        }
      },
      'go-pilot-plans': () => {
        trackEvent('ver_planes', { origen: 'nav' });
        location.hash = '#/planes';
      },
      'dismiss-wtp-banner': () => {
        localStorage.removeItem('merito_wtp_prompt');
        const b = document.getElementById('wtpBanner');
        if (b) { b.classList.add('hidden'); b.innerHTML = ''; }
      },
      'dismiss-reg-confirm': () => {
        sessionStorage.removeItem('merito_reg_confirm');
        const b = document.getElementById('regConfirmBanner');
        if (b) { b.classList.add('hidden'); b.innerHTML = ''; }
      },
      'open-course': (el) => openCourse(el.dataset.courseId),
      'open-module': (el) => openModule(el.dataset.courseId, accionNumero(el.dataset.moduleId)),
      'open-lesson': (el) => openLesson(el.dataset.courseId, accionNumero(el.dataset.lessonIndex)),
      'open-course-assessment': (el) => window.openCourseAssessment(el.dataset.courseId),
      'close-course-assessment': () => window.closeCourseAssessment(),
      'answer-quiz': (el) => answerQuiz(accionNumero(el.dataset.optionIndex)),
      'answer-api-quiz': (el) => answerApiQuiz(el.dataset.quizId, el.dataset.optionId),
      'complete-lesson': () => completeLessonFromFooter()
    });

    /**
     * Resuelve la acción del elemento más cercano que la declare.
     * Los controles con `data-action` son exclusivos de la aplicación, así que
     * el evento nunca navega ni recarga la página (equivalente al antiguo
     * `return false` de los manejadores en línea).
     */
    function manejarAccionDelegada(event) {
      const objetivo = event.target && typeof event.target.closest === 'function'
        ? event.target.closest('[data-action]')
        : null;
      if (!objetivo) return;

      const accion = ACCIONES[objetivo.dataset.action];
      if (!accion) return;

      if (event.type !== 'change') event.preventDefault();
      accion(objetivo, event);
    }

    /** Registra los oyentes únicos de la interfaz. Se llama una sola vez en init(). */
    function iniciarDelegacionDeEventos() {
      document.addEventListener('click', manejarAccionDelegada);
      document.addEventListener('submit', manejarAccionDelegada);
      document.addEventListener('change', manejarAccionDelegada);
      document.addEventListener('input', manejarAccionDelegada);
    }
