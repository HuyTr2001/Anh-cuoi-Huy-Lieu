/* ==========================================================================
   Sổ Lưu Bút Gia Đình — Gia Huy & Dương Liễu (25/12 & 27/12/2026)
   - Hỗ trợ lưu lời chúc trực tuyến qua Google Trang Tính (Google Apps Script)
   - Tự động lưu an toàn trên thiết bị (localStorage) khi chưa gắn link Google
   - Có gợi ý lời chúc chạm 1 lần, thả tim, phân trang và lời nhắc khéo khi cuộn
   ========================================================================== */

/* --------------------------------------------------------------------------
   CẤU HÌNH KẾT NỐI GOOGLE TRANG TÍNH (MIỄN PHÍ)
   Để mọi lời chúc từ điện thoại của ông bà, cô chú, bạn bè lưu chung vào 1 bảng,
   chỉ cần dán đường link Web App Google Apps Script vào giữa hai dấu nháy bên dưới
   (xem hướng dẫn 5 bước cực dễ trong file HUONG-DAN-SO-LUU-BUT.txt).
   Ví dụ: endpoint: 'https://script.google.com/macros/s/AKfycb.../exec'
   -------------------------------------------------------------------------- */
window.GUESTBOOK_CONFIG = window.GUESTBOOK_CONFIG || {
  endpoint: 'https://script.google.com/macros/s/AKfycbzH-zcpnEQrcCR4m_EZkAO8hIG5q_fgCTcxDMJ_TgxCKMXDjmVhsJYw2Ufvki8cXNrUpw/exec'
};

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     HẰNG SỐ & DỮ LIỆU KHỞI TẠO
     ------------------------------------------------------------------------ */
  const STORAGE_WISHES_KEY = 'wedding_wishes_hl_v1';
  const STORAGE_HEARTS_LIKED_KEY = 'wedding_wishes_hearts_liked_hl_v1';
  const STORAGE_HEARTS_DELTA_KEY = 'wedding_wishes_hearts_delta_hl_v1';
  const SESSION_NUDGE_DISMISSED_KEY = 'wedding_nudge_dismissed_hl_v1';
  const SESSION_SUBMITTED_KEY = 'wedding_guestbook_submitted_hl_v1';

  const PAGE_SIZE = 6;
  const SUBMIT_COOLDOWN_MS = 5000;
  const MAX_MESSAGE_LENGTH = 500;
  const MAX_NAME_LENGTH = 80;

  // 6 gợi ý lời chúc ấm áp để ông bà, cô chú và bạn bè chạm 1 lần là điền ngay
  const QUICK_BLESSINGS = [
    {
      label: 'Trăm năm hạnh phúc',
      text: 'Chúc Gia Huy và Dương Liễu trăm năm hạnh phúc, luôn yêu thương, nhường nhịn và nắm chặt tay nhau đi hết chặng đường dài.'
    },
    {
      label: 'Sớm đón tin vui',
      text: 'Chúc hai vợ chồng xây dựng tổ ấm thật bình an, thuận hòa, đủ đầy và sớm đón thêm thiên thần nhỏ cho hai bên gia đình thêm rộn ràng!'
    },
    {
      label: 'Gia đình thuận hòa',
      text: 'Chúc hai con luôn mạnh khỏe, công việc hanh thông, trong ấm ngoài êm và mãi giữ trọn nụ cười rạng rỡ như ngày cưới hôm nay.'
    },
    {
      label: 'Yêu thương bền lâu',
      text: 'Chúc mừng hạnh phúc Gia Huy & Dương Liễu! Chúc hai bạn mỗi ngày bên nhau đều thật dịu dàng, ngọt ngào và trọn vẹn yêu thương.'
    },
    {
      label: 'Bình an & viên mãn',
      text: 'Chúc đôi uyên ương bước sang trang mới thật nhiều niềm vui, tài lộc dồi dào, vạn sự như ý và mãi mặn nồng như thuở ban đầu!'
    },
    {
      label: 'Sum vầy hai họ',
      text: 'Thật vui khi được chứng kiến ngày trọng đại của hai cháu. Chúc Gia Huy và Dương Liễu sống đời hạnh phúc, hiếu thuận và sum vầy bên hai bên gia đình!'
    }
  ];

  // 3 lời chúc mở đầu trang trọng, tự nhiên để Sổ Lưu Bút luôn ấm cúng ngay lần đầu mở
  const STARTER_WISHES = [
    {
      id: 'starter-1',
      name: 'Ông Bà Nội Ngoại',
      relation: 'Ông Bà',
      message: 'Chúc hai cháu Gia Huy và Dương Liễu trăm năm tình viên mãn, bạc đầu nghĩa phu thê. Luôn biết yêu thương, chia sẻ và giữ gìn nếp nhà ấm êm, hiếu thuận hai bên gia đình.',
      timeLabel: 'Lời chúc mở đầu',
      hearts: 12,
      isStarter: true
    },
    {
      id: 'starter-2',
      name: 'Cô Chú & Các Bác',
      relation: 'Cô Chú / Bác',
      message: 'Chúc mừng hai cháu chính thức về chung một nhà! Mong hai vợ chồng luôn mạnh khỏe, công việc thuận lợi, đồng lòng vượt qua mọi chặng đường và sớm đón tin vui cho cả nhà cùng mừng.',
      timeLabel: 'Lưu bút gia đình',
      hearts: 8,
      isStarter: true
    },
    {
      id: 'starter-3',
      name: 'Hội Bạn Thân Hai Đứa',
      relation: 'Bạn Bè',
      message: 'Cuối cùng cũng tới ngày được thấy Gia Huy và Dương Liễu nắm tay nhau bước vào lễ đường! Chúc hai bạn giữ mãi sự ngọt ngào, bình an và có thật nhiều chuyến đi hạnh phúc cùng nhau nhé.',
      timeLabel: 'Kỷ niệm ngày vui',
      hearts: 6,
      isStarter: true
    }
  ];

  /* ------------------------------------------------------------------------
     THAM CHIẾU PHẦN TỬ DOM
     ------------------------------------------------------------------------ */
  const sectionEl = document.getElementById('so-luu-but');
  const albumSectionEl = document.getElementById('khu-vuc-album');
  const heroWishBtnEl = document.getElementById('hero-wish-btn');
  const heroSectionEl = document.querySelector('.hero-section');
  const formEl = document.getElementById('guestbook-form');
  const nameInputEl = document.getElementById('wish-name');
  const relationSelectEl = document.getElementById('wish-relation');
  const suggestionsEl = document.getElementById('wish-suggestions');
  const messageInputEl = document.getElementById('wish-message');
  const submitBtnEl = document.getElementById('wish-submit-btn');
  const formStatusEl = document.getElementById('wish-form-status');

  const wishesCountEl = document.getElementById('wishes-count');
  const wishesListEl = document.getElementById('wishes-list');
  const loadMoreWrapEl = document.getElementById('wishes-load-more-wrap');
  const loadMoreBtnEl = document.getElementById('wishes-load-more-btn');
  const syncNoteEl = document.getElementById('wishes-sync-note');

  const nudgeEl = document.getElementById('guestbook-nudge');
  const nudgeOpenBtnEl = document.getElementById('nudge-open-btn');
  const nudgeCloseBtnEl = document.getElementById('nudge-close-btn');
  const toastEl = document.getElementById('toast');

  // Nếu trang không có khu vực Sổ Lưu Bút thì dừng an toàn
  if (!sectionEl && !formEl && !wishesListEl) {
    return;
  }

  /* ------------------------------------------------------------------------
     TRẠNG THÁI HOẠT ĐỘNG
     ------------------------------------------------------------------------ */
  let wishes = [];
  let visibleCount = PAGE_SIZE;
  let isSubmitting = false;
  let lastSubmitAt = 0;
  let localToastTimer = null;
  let nudgeActivated = false;
  let syncMode = 'local'; // 'local' | 'remote-ok' | 'remote-offline'

  function getEndpoint() {
    const cfg = window.GUESTBOOK_CONFIG;
    if (!cfg || typeof cfg.endpoint !== 'string') return '';
    return cfg.endpoint.trim();
  }

  /* ------------------------------------------------------------------------
     TIỆN ÍCH LƯU TRỮ AN TOÀN (LOCALSTORAGE & SESSIONSTORAGE)
     ------------------------------------------------------------------------ */
  function readJsonStorage(storage, key, fallback) {
    try {
      const raw = storage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function writeJsonStorage(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch (err) {
      // Trình duyệt ở chế độ riêng tư hoặc đầy bộ nhớ: bỏ qua nhẹ nhàng
    }
  }

  function readSessionFlag(key) {
    try {
      return window.sessionStorage.getItem(key) === '1';
    } catch (err) {
      return false;
    }
  }

  function writeSessionFlag(key) {
    try {
      window.sessionStorage.setItem(key, '1');
    } catch (err) {
      // Bỏ qua nếu sessionStorage bị chặn
    }
  }

  function getLikedMap() {
    const data = readJsonStorage(window.localStorage, STORAGE_HEARTS_LIKED_KEY, {});
    return (data && typeof data === 'object' && !Array.isArray(data)) ? data : {};
  }

  function saveLikedMap(map) {
    writeJsonStorage(window.localStorage, STORAGE_HEARTS_LIKED_KEY, map);
  }

  function getHeartDeltaMap() {
    const data = readJsonStorage(window.localStorage, STORAGE_HEARTS_DELTA_KEY, {});
    return (data && typeof data === 'object' && !Array.isArray(data)) ? data : {};
  }

  function saveHeartDeltaMap(map) {
    writeJsonStorage(window.localStorage, STORAGE_HEARTS_DELTA_KEY, map);
  }

  function loadLocalUserWishes() {
    const stored = readJsonStorage(window.localStorage, STORAGE_WISHES_KEY, []);
    if (!Array.isArray(stored)) return [];
    return stored.filter(function (item) {
      return item && typeof item.name === 'string' && typeof item.message === 'string';
    });
  }

  function saveLocalUserWishes(list) {
    writeJsonStorage(window.localStorage, STORAGE_WISHES_KEY, list);
  }

  /* ------------------------------------------------------------------------
     TIỆN ÍCH HIỂN THỊ TIẾNG VIỆT
     ------------------------------------------------------------------------ */
  function showToast(message) {
    if (!toastEl || !message) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(localToastTimer);
    localToastTimer = setTimeout(function () {
      toastEl.hidden = true;
    }, 3200);
  }

  function setFormStatus(message, type) {
    if (!formStatusEl) return;
    formStatusEl.textContent = message || '';
    formStatusEl.classList.remove('is-error', 'is-success', 'is-info');
    if (type) {
      formStatusEl.classList.add('is-' + type);
    }
  }

  function getInitials(fullName) {
    const clean = String(fullName || '').trim().replace(/\s+/g, ' ');
    if (!clean) return '♥';
    const parts = clean.split(' ').filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toLocaleUpperCase('vi-VN');
    }
    const firstChar = parts[0].charAt(0);
    const lastChar = parts[parts.length - 1].charAt(0);
    return (firstChar + lastChar).toLocaleUpperCase('vi-VN');
  }

  function padTwo(num) {
    return num < 10 ? '0' + num : String(num);
  }

  function formatWishTime(wish) {
    if (wish.timeLabel && !wish.createdAt) {
      return wish.timeLabel;
    }

    const raw = wish.createdAt;
    if (!raw) {
      return wish.timeLabel || 'Kỷ niệm ngày vui';
    }

    const dateObj = typeof raw === 'number' ? new Date(raw) : new Date(raw);
    if (isNaN(dateObj.getTime())) {
      return String(raw);
    }

    const diffMs = Date.now() - dateObj.getTime();
    if (diffMs >= 0 && diffMs < 60 * 1000) {
      return 'Vừa xong';
    }
    if (diffMs >= 0 && diffMs < 60 * 60 * 1000) {
      const mins = Math.max(1, Math.floor(diffMs / 60000));
      return mins + ' phút trước';
    }
    if (diffMs >= 0 && diffMs < 24 * 60 * 60 * 1000) {
      const hours = Math.max(1, Math.floor(diffMs / 3600000));
      return hours + ' giờ trước';
    }

    return (
      padTwo(dateObj.getDate()) +
      '/' +
      padTwo(dateObj.getMonth() + 1) +
      '/' +
      dateObj.getFullYear()
    );
  }

  function normalizeWish(raw, index) {
    const baseHearts = Number(raw.hearts);
    return {
      id: String(raw.id || ('wish-' + index + '-' + Date.now())),
      row: typeof raw.row === 'number' ? raw.row : null,
      name: String(raw.name || 'Người thân gia đình').trim().slice(0, MAX_NAME_LENGTH),
      relation: String(raw.relation || 'Người Thân Hai Họ').trim().slice(0, 60),
      message: String(raw.message || '').trim().slice(0, MAX_MESSAGE_LENGTH),
      createdAt: raw.createdAt || null,
      timeLabel: raw.timeLabel || '',
      hearts: isNaN(baseHearts) || baseHearts < 0 ? 0 : Math.floor(baseHearts),
      isStarter: Boolean(raw.isStarter),
      isJustAdded: Boolean(raw.isJustAdded)
    };
  }

  function getEffectiveHeartCount(wish) {
    const deltaMap = getHeartDeltaMap();
    const delta = Number(deltaMap[wish.id] || 0);
    const total = (Number(wish.hearts) || 0) + (isNaN(delta) ? 0 : delta);
    return Math.max(0, total);
  }

  function updateSyncNote() {
    if (!syncNoteEl) return;
    if (syncMode === 'remote-ok') {
      syncNoteEl.textContent =
        'Sổ Lưu Bút đang kết nối trực tuyến — mọi lời chúc của hai bên gia đình đều được lưu giữ chung.';
    } else if (syncMode === 'remote-offline') {
      syncNoteEl.textContent =
        'Tạm thời chưa tải được danh sách trực tuyến. Lời chúc mới vẫn được lưu an toàn ngay trên máy này.';
    } else {
      syncNoteEl.textContent =
        'Lời chúc được lưu ngay trên thiết bị này để gia đình xem lại bất cứ lúc nào.';
    }
  }

  /* ------------------------------------------------------------------------
     1. TẠO 6 CHIP GỢI Ý LỜI CHÚC CHẠM 1 LẦN
     ------------------------------------------------------------------------ */
  function renderQuickBlessings() {
    if (!suggestionsEl) return;
    suggestionsEl.textContent = '';

    QUICK_BLESSINGS.forEach(function (item, idx) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'wish-chip';
      chip.dataset.chipIndex = String(idx);
      chip.setAttribute('aria-pressed', 'false');
      chip.title = item.text;
      chip.textContent = item.label;

      chip.addEventListener('click', function () {
        if (!messageInputEl) return;

        messageInputEl.value = item.text;
        const allChips = suggestionsEl.querySelectorAll('.wish-chip');
        allChips.forEach(function (other) {
          const isCurrent = other === chip;
          other.classList.toggle('is-selected', isCurrent);
          other.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
        });

        setFormStatus('Đã điền sẵn lời chúc gợi ý — bạn có thể chỉnh sửa thêm nếu muốn.', 'info');
        messageInputEl.focus();
      });

      suggestionsEl.appendChild(chip);
    });

    if (messageInputEl) {
      messageInputEl.addEventListener('input', function () {
        const currentVal = messageInputEl.value.trim();
        const allChips = suggestionsEl.querySelectorAll('.wish-chip');
        allChips.forEach(function (chip) {
          const idx = Number(chip.dataset.chipIndex);
          const matched = QUICK_BLESSINGS[idx] && QUICK_BLESSINGS[idx].text === currentVal;
          chip.classList.toggle('is-selected', Boolean(matched));
          chip.setAttribute('aria-pressed', matched ? 'true' : 'false');
        });
      });
    }
  }

  /* ------------------------------------------------------------------------
     2. HIỂN THỊ DANH SÁCH LỜI CHÚC & PHÂN TRANG & THẢ TIM (AN TOÀN XSS)
     ------------------------------------------------------------------------ */
  function buildWishCard(wish) {
    const likedMap = getLikedMap();
    const isLiked = Boolean(likedMap[wish.id]);
    const heartCount = getEffectiveHeartCount(wish);

    const card = document.createElement('article');
    card.className = 'wish-card' + (wish.isJustAdded ? ' is-new' : '');
    card.dataset.wishId = wish.id;

    // Đầu thẻ: Avatar + Tên + Vai vế + Thời gian
    const header = document.createElement('div');
    header.className = 'wish-card-header';

    const avatar = document.createElement('div');
    avatar.className = 'wish-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = getInitials(wish.name);

    const authorMeta = document.createElement('div');
    authorMeta.className = 'wish-author-meta';

    const authorEl = document.createElement('h4');
    authorEl.className = 'wish-author';
    authorEl.textContent = wish.name;

    const relationEl = document.createElement('span');
    relationEl.className = 'wish-relation-tag';
    relationEl.textContent = wish.relation;

    authorMeta.appendChild(authorEl);
    authorMeta.appendChild(relationEl);

    const timeEl = document.createElement('time');
    timeEl.className = 'wish-time';
    timeEl.textContent = formatWishTime(wish);

    header.appendChild(avatar);
    header.appendChild(authorMeta);
    header.appendChild(timeEl);

    // Nội dung lời chúc (chỉ dùng textContent để ngăn XSS tuyệt đối)
    const bodyEl = document.createElement('p');
    bodyEl.className = 'wish-body';
    bodyEl.textContent = wish.message;

    // Chân thẻ: Nút Thả tim
    const footer = document.createElement('div');
    footer.className = 'wish-card-footer';

    const heartBtn = document.createElement('button');
    heartBtn.type = 'button';
    heartBtn.className = 'wish-heart-btn' + (isLiked ? ' is-liked' : '');
    heartBtn.setAttribute('aria-pressed', isLiked ? 'true' : 'false');
    heartBtn.setAttribute('aria-label', 'Thả tim cho lời chúc của ' + wish.name);

    const heartIcon = document.createElement('span');
    heartIcon.className = 'wish-heart-icon';
    heartIcon.setAttribute('aria-hidden', 'true');
    heartIcon.textContent = isLiked ? '♥' : '♡';

    const heartLabel = document.createElement('span');
    heartLabel.className = 'wish-heart-label';
    heartLabel.textContent = isLiked ? 'Đã thả tim' : 'Thả tim';

    const heartCountEl = document.createElement('span');
    heartCountEl.className = 'wish-heart-count';
    heartCountEl.textContent = String(heartCount);

    heartBtn.appendChild(heartIcon);
    heartBtn.appendChild(heartLabel);
    heartBtn.appendChild(heartCountEl);

    heartBtn.addEventListener('click', function () {
      toggleHeart(wish, heartBtn, heartIcon, heartLabel, heartCountEl);
    });

    footer.appendChild(heartBtn);

    card.appendChild(header);
    card.appendChild(bodyEl);
    card.appendChild(footer);

    return card;
  }

  function toggleHeart(wish, btnEl, iconEl, labelEl, countEl) {
    const likedMap = getLikedMap();
    const deltaMap = getHeartDeltaMap();
    const wasLiked = Boolean(likedMap[wish.id]);
    const nextLiked = !wasLiked;
    const step = nextLiked ? 1 : -1;

    if (nextLiked) {
      likedMap[wish.id] = true;
    } else {
      delete likedMap[wish.id];
    }
    saveLikedMap(likedMap);

    // Nếu là lời chúc lưu cục bộ thì cập nhật trực tiếp trong danh sách cục bộ
    const localWishes = loadLocalUserWishes();
    const localIdx = localWishes.findIndex(function (item) {
      return item.id === wish.id;
    });

    if (localIdx !== -1) {
      localWishes[localIdx].hearts = Math.max(0, (Number(localWishes[localIdx].hearts) || 0) + step);
      saveLocalUserWishes(localWishes);
      wish.hearts = localWishes[localIdx].hearts;
    } else {
      const currentDelta = Number(deltaMap[wish.id] || 0);
      deltaMap[wish.id] = currentDelta + step;
      saveHeartDeltaMap(deltaMap);
    }

    const updatedCount = getEffectiveHeartCount(wish);
    btnEl.classList.toggle('is-liked', nextLiked);
    btnEl.setAttribute('aria-pressed', nextLiked ? 'true' : 'false');
    iconEl.textContent = nextLiked ? '♥' : '♡';
    labelEl.textContent = nextLiked ? 'Đã thả tim' : 'Thả tim';
    countEl.textContent = String(updatedCount);

    if (nextLiked) {
      showToast('Đã thả tim cho lời chúc của ' + wish.name + ' ♥');
    }

    // Đồng bộ nhẹ lên Google Apps Script nếu đã cấu hình endpoint và là dòng từ bảng tính
    const endpoint = getEndpoint();
    if (endpoint && !wish.isStarter) {
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'heart',
          id: wish.id,
          row: wish.row,
          name: wish.name,
          createdAt: wish.createdAt,
          delta: step
        })
      }).catch(function () {
        // Không làm phiền người dùng nếu mất mạng tạm thời
      });
    }
  }

  function renderWishes() {
    if (!wishesListEl) return;

    if (wishesCountEl) {
      wishesCountEl.textContent = wishes.length + ' lời chúc';
    }

    wishesListEl.textContent = '';

    const toShow = wishes.slice(0, visibleCount);
    const fragment = document.createDocumentFragment();
    toShow.forEach(function (wish) {
      fragment.appendChild(buildWishCard(wish));
    });
    wishesListEl.appendChild(fragment);

    // Phân trang: ẩn nút nếu đã hiện đủ tất cả lời chúc
    if (loadMoreWrapEl) {
      const remaining = wishes.length - toShow.length;
      if (remaining > 0) {
        loadMoreWrapEl.hidden = false;
        if (loadMoreBtnEl) {
          const btnLabel = loadMoreBtnEl.querySelector('span:not([aria-hidden="true"])');
          const nextText = 'Xem thêm lời chúc (còn ' + remaining + ')';
          if (btnLabel) {
            btnLabel.textContent = nextText;
          } else {
            loadMoreBtnEl.textContent = nextText;
          }
        }
      } else {
        loadMoreWrapEl.hidden = true;
      }
    }

    updateSyncNote();
  }

  if (loadMoreBtnEl) {
    loadMoreBtnEl.addEventListener('click', function () {
      visibleCount += PAGE_SIZE;
      renderWishes();
    });
  }

  /* ------------------------------------------------------------------------
     3. TẢI DỮ LIỆU LỜI CHÚC (GOOGLE APPS SCRIPT HOẶC LOCALSTORAGE)
     ------------------------------------------------------------------------ */
  function buildMergedLocalWishes() {
    const localUser = loadLocalUserWishes().map(function (item, i) {
      return normalizeWish(item, i);
    });
    const starters = STARTER_WISHES.map(function (item, i) {
      return normalizeWish(item, i);
    });
    return localUser.concat(starters);
  }

  function loadWishes() {
    // Hiển thị ngay bản cục bộ + lời chúc mở đầu để trang mở ra tức thì không bị trống
    wishes = buildMergedLocalWishes();
    syncMode = 'local';
    renderWishes();

    const endpoint = getEndpoint();
    if (!endpoint) {
      return;
    }

    fetch(endpoint, { method: 'GET' })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('HTTP ' + response.status);
        }
        return response.json();
      })
      .then(function (payload) {
        if (!payload || payload.ok === false || !Array.isArray(payload.wishes)) {
          throw new Error('Dữ liệu không hợp lệ');
        }

        const remoteList = payload.wishes
          .filter(function (item) {
            return item && item.name && item.message;
          })
          .map(function (item, idx) {
            return normalizeWish(item, idx);
          });

        syncMode = 'remote-ok';

        if (remoteList.length > 0) {
          // Hiển thị trực tiếp danh sách từ Google Trang Tính (tránh lặp các lời chúc mở đầu đã có sẵn trong bảng)
          wishes = remoteList;
        } else {
          wishes = buildMergedLocalWishes();
        }
        renderWishes();
      })
      .catch(function () {
        syncMode = 'remote-offline';
        wishes = buildMergedLocalWishes();
        renderWishes();
      });
  }

  /* ------------------------------------------------------------------------
     4. XỬ LÝ GỬI LỜI CHÚC MỚI (CHỐNG GỬI TRÙNG 5 GIÂY + LƯU BỀN VỮNG)
     ------------------------------------------------------------------------ */
  function setSubmittingUI(busy) {
    if (!submitBtnEl) return;
    submitBtnEl.disabled = busy;
    const labelTarget = submitBtnEl.querySelector('span:not([aria-hidden="true"])') || submitBtnEl;
    if (busy) {
      if (!submitBtnEl.dataset.defaultText) {
        submitBtnEl.dataset.defaultText = labelTarget.textContent.trim() || 'Gửi Lời Chúc Mừng';
      }
      labelTarget.textContent = 'Đang gửi lời chúc...';
    } else if (submitBtnEl.dataset.defaultText) {
      labelTarget.textContent = submitBtnEl.dataset.defaultText;
    }
  }

  function clearSelectedChips() {
    if (!suggestionsEl) return;
    suggestionsEl.querySelectorAll('.wish-chip').forEach(function (chip) {
      chip.classList.remove('is-selected');
      chip.setAttribute('aria-pressed', 'false');
    });
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    if (!nameInputEl || !messageInputEl) return;

    if (isSubmitting) {
      return;
    }

    const now = Date.now();
    if (lastSubmitAt > 0 && now - lastSubmitAt < SUBMIT_COOLDOWN_MS) {
      const waitSec = Math.ceil((SUBMIT_COOLDOWN_MS - (now - lastSubmitAt)) / 1000);
      setFormStatus(
        'Bạn vừa gửi lời chúc rồi, vui lòng đợi ' + waitSec + ' giây trước khi gửi thêm nhé.',
        'info'
      );
      return;
    }

    const name = nameInputEl.value.trim();
    const relation = relationSelectEl ? relationSelectEl.value.trim() : 'Người Thân Hai Họ';
    const message = messageInputEl.value.trim();

    if (name.length < 2) {
      setFormStatus('Xin mời nhập tên của bạn (ít nhất 2 ký tự) để hai vợ chồng tiện ghi nhớ nhé.', 'error');
      nameInputEl.focus();
      return;
    }

    if (message.length < 5) {
      setFormStatus('Xin mời viết đôi lời chúc (hoặc chạm chọn 1 lời chúc gợi ý phía trên) nhé.', 'error');
      messageInputEl.focus();
      return;
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
      setFormStatus('Lời chúc tối đa ' + MAX_MESSAGE_LENGTH + ' ký tự, bạn vui lòng rút gọn một chút nhé.', 'error');
      messageInputEl.focus();
      return;
    }

    const newWish = normalizeWish(
      {
        id: 'local-' + now + '-' + Math.floor(Math.random() * 1000),
        name: name,
        relation: relation || 'Người Thân Hai Họ',
        message: message,
        createdAt: new Date(now).toISOString(),
        hearts: 0,
        isJustAdded: true
      },
      0
    );

    isSubmitting = true;
    setSubmittingUI(true);
    setFormStatus('Đang lưu lời chúc của bạn vào Sổ Lưu Bút...', 'info');

    const endpoint = getEndpoint();

    function finalizeSuccess(savedWish, savedRemote) {
      lastSubmitAt = Date.now();
      isSubmitting = false;
      setSubmittingUI(false);

      // Nếu lưu cục bộ hoặc dự phòng offline thì lưu vào localStorage để tải lại trang vẫn còn
      if (!savedRemote) {
        const existingLocal = loadLocalUserWishes();
        const storedCopy = Object.assign({}, savedWish, { isJustAdded: false });
        existingLocal.unshift(storedCopy);
        saveLocalUserWishes(existingLocal);
      }

      // Đưa lời chúc mới lên ngay đầu danh sách
      wishes.forEach(function (w) {
        w.isJustAdded = false;
      });
      wishes.unshift(savedWish);
      renderWishes();

      // Ghi nhận đã gửi trong phiên để ẩn lời nhắc khéo
      writeSessionFlag(SESSION_SUBMITTED_KEY);
      hideNudgePermanently();

      // Làm sạch ô nhập cho lần gửi tiếp theo
      if (formEl) {
        formEl.reset();
      }
      clearSelectedChips();

      setFormStatus(
        'Cảm ơn ' + savedWish.name + ' thật nhiều! Lời chúc ấm áp đã được lưu vào Sổ Lưu Bút của Gia Huy & Dương Liễu.',
        'success'
      );
      showToast('Đã gửi lời chúc mừng tới Gia Huy & Dương Liễu ♥');
    }

    if (!endpoint) {
      // Lưu ngay vào localStorage (không cần chờ mạng)
      finalizeSuccess(newWish, false);
      return;
    }

    // Gửi lên Google Apps Script bằng text/plain để tránh lỗi CORS preflight trên trình duyệt
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'add',
        name: newWish.name,
        relation: newWish.relation,
        message: newWish.message
      })
    })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('HTTP ' + response.status);
        }
        return response.json();
      })
      .then(function (result) {
        if (result && result.ok && result.wish) {
          syncMode = 'remote-ok';
          const remoteWish = normalizeWish(
            Object.assign({}, result.wish, { isJustAdded: true }),
            0
          );
          finalizeSuccess(remoteWish, true);
        } else {
          throw new Error('Không thể lưu trực tuyến');
        }
      })
      .catch(function () {
        // Nếu rớt mạng hoặc link Apps Script chưa bật: vẫn lưu an toàn trên máy để khách không mất công viết
        syncMode = 'remote-offline';
        finalizeSuccess(newWish, false);
      });
  }

  if (formEl) {
    formEl.addEventListener('submit', handleFormSubmit);
  }

  /* ------------------------------------------------------------------------
     5. LỜI NHẮC KHÉO KHI CUỘN TRANG (#guestbook-nudge)
     - Hiện nhẹ nhàng ĐÚNG 1 LẦN khi khách đã xem qua khoảng 45% trang hoặc vào khu album
     - Không bao giờ hiện khi Lightbox đang mở hoặc khi đang xem chính Sổ Lưu Bút
     - Tự ghi nhớ trong sessionStorage nếu khách đã đóng hoặc đã gửi lời chúc
     ------------------------------------------------------------------------ */
  function isLightboxOpen() {
    return document.body.classList.contains('lightbox-open');
  }

  function isHeroAreaVisible() {
    const viewH = window.innerHeight || document.documentElement.clientHeight || 800;
    if (heroWishBtnEl) {
      const btnRect = heroWishBtnEl.getBoundingClientRect();
      // Ẩn lời nhắc chừng nào nút "Gửi Lời Chúc" trên trang bìa còn trong (hoặc sát) khung nhìn
      if (btnRect.bottom > -40 && btnRect.top < viewH) {
        return true;
      }
    }
    if (heroSectionEl) {
      const heroRect = heroSectionEl.getBoundingClientRect();
      if (heroRect.bottom > 80) {
        return true;
      }
    }
    return false;
  }

  function isPastAlbumHeader() {
    if (!albumSectionEl) {
      return (window.scrollY || window.pageYOffset || 0) > 600;
    }
    const albumRect = albumSectionEl.getBoundingClientRect();
    return albumRect.top <= -220;
  }

  function isGuestbookInView() {
    if (!sectionEl) return false;
    const rect = sectionEl.getBoundingClientRect();
    const viewH = window.innerHeight || document.documentElement.clientHeight || 800;
    return rect.top < viewH * 0.9 && rect.bottom > 60;
  }

  function hideNudgePermanently() {
    if (nudgeEl) {
      nudgeEl.hidden = true;
    }
    writeSessionFlag(SESSION_NUDGE_DISMISSED_KEY);
  }

  function evaluateNudgeVisibility() {
    if (!nudgeEl) return;

    if (
      readSessionFlag(SESSION_NUDGE_DISMISSED_KEY) ||
      readSessionFlag(SESSION_SUBMITTED_KEY)
    ) {
      nudgeEl.hidden = true;
      return;
    }

    // Luôn ẩn khi đang mở Lightbox, khi nút chúc trên trang bìa còn hiển thị,
    // khi chưa cuộn qua đầu khu album, hoặc khi Sổ Lưu Bút đã vào khung nhìn
    if (
      isLightboxOpen() ||
      isHeroAreaVisible() ||
      !isPastAlbumHeader() ||
      isGuestbookInView()
    ) {
      nudgeEl.hidden = true;
      return;
    }

    if (nudgeActivated) {
      nudgeEl.hidden = false;
      return;
    }

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const viewH = window.innerHeight || document.documentElement.clientHeight || 800;
    const docH = Math.max(
      document.documentElement.scrollHeight || 0,
      document.body.scrollHeight || 0
    );
    const maxScroll = Math.max(1, docH - viewH);
    const scrollRatio = scrollY / maxScroll;

    let deepInAlbum = false;
    if (albumSectionEl) {
      const albumRect = albumSectionEl.getBoundingClientRect();
      const scrolledIntoAlbum = -albumRect.top;
      const albumSpan = Math.max(1, albumRect.height - viewH * 0.5);
      const albumRatio = scrolledIntoAlbum / albumSpan;
      deepInAlbum = scrolledIntoAlbum >= 360 && albumRatio >= 0.35;
    }

    if (scrollRatio >= 0.42 || deepInAlbum) {
      nudgeActivated = true;
      nudgeEl.hidden = false;
    }
  }

  function initNudge() {
    if (!nudgeEl) return;

    // Luôn ẩn mặc định lúc mới mở trang
    nudgeEl.hidden = true;

    let scrollTicking = false;
    function onScrollCheck() {
      if (scrollTicking) return;
      scrollTicking = true;
      window.requestAnimationFrame(function () {
        scrollTicking = false;
        evaluateNudgeVisibility();
      });
    }

    window.addEventListener('scroll', onScrollCheck, { passive: true });
    window.addEventListener('resize', onScrollCheck, { passive: true });

    // Theo dõi trạng thái mở/đóng Lightbox trên <body> để ẩn lời nhắc ngay lập tức
    if (typeof MutationObserver === 'function') {
      const bodyObserver = new MutationObserver(function () {
        evaluateNudgeVisibility();
      });
      bodyObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['class']
      });
    }

    if (nudgeOpenBtnEl) {
      nudgeOpenBtnEl.addEventListener('click', function () {
        hideNudgePermanently();
        if (sectionEl) {
          sectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        if (nameInputEl) {
          setTimeout(function () {
            try {
              nameInputEl.focus({ preventScroll: true });
            } catch (err) {
              nameInputEl.focus();
            }
          }, 480);
        }
      });
    }

    if (nudgeCloseBtnEl) {
      nudgeCloseBtnEl.addEventListener('click', function () {
        hideNudgePermanently();
      });
    }
  }

  /* ------------------------------------------------------------------------
     KHỞI CHẠY SỔ LƯU BÚT
     ------------------------------------------------------------------------ */
  renderQuickBlessings();
  loadWishes();
  initNudge();
})();
