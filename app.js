/* =========================================================
   내 돈 내고 일한 영수증
   단일 페이지. 서버 없음. 저장은 브라우저 안에서만.
   ========================================================= */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var fmt = function (n) { return Number(n).toLocaleString('ko-KR'); };
  var pad2 = function (n) { return n < 10 ? '0' + n : '' + n; };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- data ---------------- */

  /* 주기 토글: 하루 / 주 / 달 / 년. f는 연간 환산 배수 */
  var PERIODS = {
    day: { label: '하루', f: 365 },
    week: { label: '주', f: 52 },
    month: { label: '달', f: 12 },
    year: { label: '년', f: 1 }
  };

  var MODES = {
    worker: {
      name: '직장인',
      en: 'OFFICE',
      card: '내 체력과 멘탈, 일시불',
      stamp: '생존확인',
      empties: ['웃음 (면세)', '월급 (스침)'],
      copy: '야근, 커피, 회식까지 다 넣었습니다. 빠진 건 월급뿐입니다.',
      items: [
        { key: 'overtime', label: '야근', unit: '회', price: 12000, item: '야근 수당 미지급분', unpaid: true,
          periods: [
            { k: 'week', f: 52, min: 0, max: 7, step: 1 },
            { k: 'month', f: 12, min: 0, max: 31, step: 1 },
            { k: 'year', f: 1, min: 0, max: 365, step: 1 }
          ], def: { p: 'month', v: 4 } },
        { key: 'coffee', label: '커피', unit: '잔', price: 4500, item: '커피 수혈비',
          periods: [
            { k: 'day', f: 365, min: 0, max: 8, step: 1 },
            { k: 'week', f: 52, min: 0, max: 56, step: 1 },
            { k: 'month', f: 12, min: 0, max: 240, step: 1 },
            { k: 'year', f: 1, min: 0, max: 2900, step: 1 }
          ], def: { p: 'day', v: 2 } },
        { key: 'dinner', label: '회식', unit: '회', price: 38000, item: '회식 참석비',
          periods: [
            { k: 'week', f: 52, min: 0, max: 7, step: 1 },
            { k: 'month', f: 12, min: 0, max: 16, step: 1 },
            { k: 'year', f: 1, min: 0, max: 200, step: 1 }
          ], def: { p: 'month', v: 2 } },
        { key: 'quit', label: '퇴사 충동', unit: '회', price: 5000, item: '퇴사 충동 인내비',
          periods: [
            { k: 'week', f: 52, min: 0, max: 7, step: 1 },
            { k: 'month', f: 12, min: 0, max: 31, step: 1 },
            { k: 'year', f: 1, min: 0, max: 365, step: 1 }
          ], def: { p: 'month', v: 8 } },
        { key: 'commute', label: '출근', unit: '회', price: 3000, item: '출근 교통비',
          periods: [
            { k: 'week', f: 52, min: 0, max: 7, step: 1 },
            { k: 'month', f: 12, min: 0, max: 31, step: 1 },
            { k: 'year', f: 1, min: 0, max: 365, step: 1 }
          ], def: { p: 'week', v: 5 } },
        { key: 'praise', label: '칭찬', unit: '회', price: 30000, item: '상사 칭찬 (귀함)',
          periods: [
            { k: 'month', f: 12, min: 0, max: 10, step: 1 },
            { k: 'year', f: 1, min: 0, max: 120, step: 1 }
          ], def: { p: 'year', v: 3 } }
      ],
      presets: [
        { name: '야근 제조기', v: [144, 1095, 36, 156, 260, 1] },
        { name: '칼퇴 요정', v: [12, 260, 6, 12, 260, 12] },
        { name: '평범한 회사원', v: [48, 730, 24, 96, 260, 3] }
      ],
      reviews: [
        { when: function (v) { return v.overtime >= 90; }, text: function (v) { return '야근이 이제 취미인 줄 알았는데, 어느새 특기가 됐습니다. ' + v.overtime + '회면 충분히 자격이 있습니다.'; } },
        { when: function (v) { return v.coffee >= 400; }, text: function (v) { return '몸속에 커피가 40퍼센트쯤 흐릅니다. 나머지는 한숨이고요.'; } },
        { when: function (v) { return v.quit >= 100; }, text: function (v) { return '퇴사 충동이 ' + v.quit + '번입니다. 한 번만 진짜였어도 지금쯤 다른 데 있겠네요.'; } },
        { when: function (v) { return v.dinner >= 28; }, text: function (v) { return '회식은 ' + v.dinner + '번, 기억은 3번. 나머지는 다음 날 아침에 알았습니다.'; } },
        { when: function (v) { return v.praise <= 2; }, text: function (v) { return '칭찬은 세 번 들었는데 그중 두 번은 제가 했습니다. 나머지 한 번은 헷갈립니다.'; } },
        { when: function (v) { return v.overtime <= 5 && v.coffee <= 150; }, text: function () { return '야근도 커피도 적은 한 해였습니다. 대신 칼퇴를 아주 열심히 했습니다.'; } },
        { when: function () { return true; }, text: function () { return '회사는 그대로인데 나만 조금 닳았습니다. 그래도 1년을 채웠습니다.'; } }
      ]
    },

    maker: {
      name: 'AI 메이커',
      en: 'BUILDER',
      card: '내 수면과 카드값, 일시불',
      stamp: '배포완료',
      empties: ['웃음 (면세)', '수익 (미정)'],
      copy: '새벽 작업과 AI 구독료까지 넣었습니다. 수익 칸은 아직 비어 있습니다.',
      items: [
        { key: 'dawn', label: '새벽 코딩', unit: '회', price: 15000, item: '새벽 코딩 수면 부족비',
          periods: [
            { k: 'week', f: 52, min: 0, max: 7, step: 1 },
            { k: 'month', f: 12, min: 0, max: 31, step: 1 },
            { k: 'year', f: 1, min: 0, max: 365, step: 1 }
          ], def: { p: 'week', v: 1 } },
        { key: 'sub', label: 'AI 구독', unit: '개월', price: 22000, item: 'AI 구독료 12개월', unpaid: true,
          periods: [
            { k: 'year', f: 12, min: 0, max: 12, step: 1, unit: '개' }
          ], def: { p: 'year', v: 4 } },
        { key: 'killed', label: '접은 아이디어', unit: '개', price: 30000, item: '접은 아이디어 기회비용',
          periods: [
            { k: 'month', f: 12, min: 0, max: 30, step: 1 },
            { k: 'year', f: 1, min: 0, max: 300, step: 1 }
          ], def: { p: 'month', v: 2 } },
        { key: 'shipped', label: '올린 프로젝트', unit: '개', price: 10000, item: '프로젝트 서버비',
          periods: [
            { k: 'month', f: 12, min: 0, max: 12, step: 1 },
            { k: 'year', f: 1, min: 0, max: 60, step: 1 }
          ], def: { p: 'year', v: 6 } },
        { key: 'learned', label: '배운 것', unit: '개', price: 5000, item: '새로 배운 것 (값 환산)',
          periods: [
            { k: 'month', f: 12, min: 0, max: 40, step: 1 },
            { k: 'year', f: 1, min: 0, max: 500, step: 1 }
          ], def: { p: 'month', v: 7 } },
        { key: 'prompt', label: '프롬프트', unit: '번', price: 500, item: '프롬프트 노가다비',
          periods: [
            { k: 'day', f: 365, min: 0, max: 40, step: 1 },
            { k: 'week', f: 52, min: 0, max: 60, step: 1 },
            { k: 'month', f: 12, min: 0, max: 260, step: 1 },
            { k: 'year', f: 1, min: 0, max: 3200, step: 1 }
          ], def: { p: 'week', v: 24 } }
      ],
      presets: [
        { name: '새벽 3시 메이커', v: [104, 72, 120, 24, 240, 3120] },
        { name: '일단 접었습니다', v: [26, 24, 96, 12, 60, 520] },
        { name: '사이드 프로젝트', v: [52, 48, 24, 6, 84, 1248] }
      ],
      reviews: [
        { when: function (v) { return v.dawn >= 100; }, text: function (v) { return '새벽 3시의 나는 늘 천재였습니다. 아침 9시의 나는 기억이 없지만요.'; } },
        { when: function (v) { return v.sub >= 6; }, text: function (v) { return '구독 결제만 보면 프로 개발자, 통장을 보면 취미 개발자입니다.'; } },
        { when: function (v) { return v.killed >= 60; }, text: function (v) { return '접은 아이디어가 ' + v.killed + '개입니다. 하나만 했어도 지금쯤 뭔가 되어 있었을 텐데요.'; } },
        { when: function (v) { return v.shipped >= 10; }, text: function (v) { return '올린 프로젝트 ' + v.shipped + '개, 수익은 아직입니다. 대신 배포는 전부 성공했습니다.'; } },
        { when: function (v) { return v.prompt >= 3000; }, text: function (v) { return '프롬프트를 ' + fmt(v.prompt) + '번 쳤습니다. 올해 손가락이 제일 열심히 일했습니다.'; } },
        { when: function (v) { return v.shipped <= 2; }, text: function (v) { return '올린 건 적지만 접은 것도 적습니다. 이게 은근히 어려운 일입니다.'; } },
        { when: function () { return true; }, text: function () { return '올해도 만들었습니다. 아무도 안 썼지만 저는 매일 씁니다.'; } }
      ]
    },

    grower: {
      name: '갓생러',
      en: 'DAILY',
      card: '내 의지와 알람, 일시불',
      stamp: '갓생인증',
      empties: ['웃음 (면세)', '의지 (할부)'],
      copy: '운동, 독서, 버틴 날까지 넣었습니다. 미룬 일도 청구했습니다.',
      items: [
        { key: 'workout', label: '운동', unit: '회', price: 8000, item: '헬스장 회비 환산',
          periods: [
            { k: 'week', f: 52, min: 0, max: 7, step: 1 },
            { k: 'month', f: 12, min: 0, max: 31, step: 1 },
            { k: 'year', f: 1, min: 0, max: 365, step: 1 }
          ], def: { p: 'week', v: 2 } },
        { key: 'books', label: '독서', unit: '권', price: 16000, item: '책값',
          periods: [
            { k: 'month', f: 12, min: 0, max: 20, step: 1 },
            { k: 'year', f: 1, min: 0, max: 200, step: 1 }
          ], def: { p: 'month', v: 2 } },
        { key: 'postponed', label: '미룬 일', unit: '개', price: 12000, item: '미룬 일 보관료', unpaid: true,
          periods: [
            { k: 'week', f: 52, min: 0, max: 20, step: 1 },
            { k: 'month', f: 12, min: 0, max: 31, step: 1 },
            { k: 'year', f: 1, min: 0, max: 300, step: 1 }
          ], def: { p: 'month', v: 4 } },
        { key: 'delivery', label: '배달 참기', unit: '회', price: 20000, item: '배달 참은 값',
          periods: [
            { k: 'week', f: 52, min: 0, max: 14, step: 1 },
            { k: 'month', f: 12, min: 0, max: 31, step: 1 },
            { k: 'year', f: 1, min: 0, max: 365, step: 1 }
          ], def: { p: 'month', v: 2 } },
        { key: 'endured', label: '버틴 날', unit: '일', price: 3000, item: '버틴 날 (대단함)',
          periods: [
            { k: 'week', f: 52, min: 0, max: 7, step: 1 },
            { k: 'month', f: 12, min: 0, max: 31, step: 1 },
            { k: 'year', f: 1, min: 0, max: 366, step: 1 }
          ], def: { p: 'week', v: 5 } },
        { key: 'sleep', label: '일찍 잔 날', unit: '일', price: 5000, item: '숙면 수당',
          periods: [
            { k: 'week', f: 52, min: 0, max: 7, step: 1 },
            { k: 'month', f: 12, min: 0, max: 31, step: 1 },
            { k: 'year', f: 1, min: 0, max: 366, step: 1 }
          ], def: { p: 'week', v: 1 } }
      ],
      presets: [
        { name: '운동만 합니다', v: [312, 6, 96, 4, 312, 26] },
        { name: '미룸 장인', v: [36, 3, 240, 24, 208, 12] },
        { name: '갓생 1년짜', v: [104, 24, 48, 24, 260, 52] }
      ],
      reviews: [
        { when: function (v) { return v.postponed >= 100; }, text: function (v) { return '미룬 일이 ' + v.postponed + '개입니다. 내년의 나에게 잘 부탁한다고 메모해 뒀습니다.'; } },
        { when: function (v) { return v.workout >= 200; }, text: function (v) { return '운동 ' + v.workout + '회. 헬스장 사장님이 이제 이름을 외웁니다.'; } },
        { when: function (v) { return v.books >= 40; }, text: function (v) { return '책은 ' + v.books + '권 읽고 두 배로 샀습니다. 서재가 제일 열심히 일했습니다.'; } },
        { when: function (v) { return v.delivery >= 50; }, text: function (v) { return '배달 앱을 ' + v.delivery + '번 참았습니다. 요리 실력이 늘었어야 하는데 라면만 늘었습니다.'; } },
        { when: function (v) { return v.endured >= 300; }, text: function (v) { return '1년 중 ' + v.endured + '일을 버텼습니다. 나머지는 누워서 버텼습니다.'; } },
        { when: function (v) { return v.sleep >= 150; }, text: function (v) { return '일찍 잔 날이 ' + v.sleep + '일입니다. 올해 제일 큰 성과일지도 모릅니다.'; } },
        { when: function () { return true; }, text: function () { return '완벽하진 않았지만 1년을 채웠습니다. 이 정도면 충분히 갓생입니다.'; } }
      ]
    }
  };

  var MODE_KEYS = ['worker', 'maker', 'grower'];
  var VOTE_COPY = [
    '웃었으면 한 표만. 영수증은 다시 뽑을 수 있습니다.',
    '내 올해 고생 견적 나왔습니다. 볼만했으면 한 표만 눌러주세요.',
    '친구 영수증도 뽑아주고, 시간 되면 한 표만 부탁합니다.'
  ];

  var SITE_URL = location.origin + location.pathname;

  /* ---------------- state ---------------- */

  var state = { mode: 'worker', values: [], periods: [], name: '' };
  var printing = false;
  var soundOn = true;
  var lastData = null;

  /* item의 주기 설정 하나 찾기 */
  function periodOf(item, k) {
    for (var i = 0; i < item.periods.length; i++) {
      if (item.periods[i].k === k) return item.periods[i];
    }
    return null;
  }

  function currentPeriod(i) {
    var it = MODES[state.mode].items[i];
    return periodOf(it, state.periods[i]) || it.periods[0];
  }

  /* 연간 수치(annual)를 그 항목에 가장 자연스러운 (주기, 횟수)로 되돌리기 */
  function fromAnnual(item, annual) {
    var anchor = item.periods.indexOf(periodOf(item, item.def.p));
    if (anchor < 0) anchor = 0;
    var best = null;
    item.periods.forEach(function (p, idx) {
      var n = Math.round(annual / p.f);
      n = clamp(n, p.min, p.max);
      var c = { k: p.k, n: n, exact: n * p.f === annual, err: Math.abs(annual - n * p.f), dist: Math.abs(idx - anchor) };
      if (!best) { best = c; return; }
      if (c.exact !== best.exact) { if (c.exact) best = c; return; }
      if (c.err !== best.err) { if (c.err < best.err) best = c; return; }
      if (c.dist < best.dist) best = c;
    });
    return best;
  }

  function defaultsFor(mode) {
    var items = MODES[mode].items;
    return {
      values: items.map(function (it) {
        var p = periodOf(it, it.def.p) || it.periods[0];
        return clamp(it.def.v, p.min, p.max) * p.f;
      }),
      periods: items.map(function (it) { return (periodOf(it, it.def.p) || it.periods[0]).k; })
    };
  }

  function applyDefaults(mode) {
    var d = defaultsFor(mode);
    state.mode = mode;
    state.values = d.values;
    state.periods = d.periods;
  }

  function loadFromURL() {
    var q = new URLSearchParams(location.search);
    var m = q.get('m');
    var v = q.get('v');
    var pp = q.get('p');
    var n = q.get('n');
    if (!m || MODE_KEYS.indexOf(m) < 0) return false;
    applyDefaults(m);
    if (v) {
      var parts = v.split('-').map(function (x) { return parseInt(x, 10); });
      var ps = pp ? pp.split('-') : [];
      state.values = MODES[m].items.map(function (it, i) {
        var annual = isFinite(parts[i]) ? parts[i] : state.values[i];
        var pk = ps[i] && periodOf(it, ps[i]) ? ps[i] : null;
        if (!pk) {
          var fit = fromAnnual(it, annual);
          return fit.n * periodOf(it, fit.k).f;
        }
        var p = periodOf(it, pk);
        return clamp(Math.round(annual / p.f), p.min, p.max) * p.f;
      });
      state.periods = MODES[m].items.map(function (it, i) {
        var pk = ps[i] && periodOf(it, ps[i]) ? ps[i] : null;
        if (pk) return pk;
        return fromAnnual(it, state.values[i]).k;
      });
    }
    if (n) { state.name = n.slice(0, 12); }
    return true;
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function shareURL() {
    var u = new URL(location.href);
    u.search = '';
    u.searchParams.set('m', state.mode);
    u.searchParams.set('v', state.values.join('-'));
    u.searchParams.set('p', state.periods.join('-'));
    if (state.name.trim()) u.searchParams.set('n', state.name.trim());
    return u.toString();
  }

  /* ---------------- hash / serial ---------------- */

  function fnv(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeSerial(d) {
    var seed = state.mode + '|' + state.values.join(',') + '|' + state.name;
    var h = fnv(seed);
    var tail = (h % 9000) + 1000;
    return '2026-' + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + tail;
  }

  function nowStamp() {
    var d = new Date();
    return {
      date: d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()),
      d: d
    };
  }

  /* ---------------- receipt data ---------------- */

  function computeData() {
    var mode = MODES[state.mode];
    var vals = {};
    var items = mode.items.map(function (it, i) {
      var qty = state.values[i];
      vals[it.key] = qty;
      return {
        name: it.item,
        qty: qty,
        unit: it.unit,
        price: it.price,
        amount: qty * it.price,
        unpaid: !!it.unpaid
      };
    });
    var subtotal = items.reduce(function (a, b) { return a + b.amount; }, 0);
    var rule = mode.reviews.find(function (r) { return r.when(vals, subtotal); }) || mode.reviews[mode.reviews.length - 1];
    var unpaid = items.find(function (i) { return i.unpaid && i.amount > 0; });
    var stamp = nowStamp();

    return {
      mode: state.mode,
      modeName: mode.name,
      modeEn: mode.en,
      card: mode.card,
      stamp: mode.stamp,
      empties: mode.empties,
      copy: mode.copy,
      customer: (state.name.trim() || '2026 생존자'),
      serial: makeSerial(stamp.d),
      date: stamp.date,
      items: items,
      subtotal: subtotal,
      total: subtotal,
      review: rule.text(vals, subtotal),
      unpaid: unpaid ? (unpaid.name + ' ' + fmt(unpaid.amount) + '원') : '없음 (오늘도 무사히)',
      barcode: '2026' + pad2(stamp.d.getMonth() + 1) + pad2(stamp.d.getDate()) + String(fnv(state.mode + state.values.join('')) % 9000 + 1000),
      vote: VOTE_COPY[fnv(state.mode + state.values.join('') + state.name) % VOTE_COPY.length]
    };
  }

  /* ---------------- barcode (Code 39) ---------------- */

  var C39 = {
    '0': '000110100', '1': '100100001', '2': '001100001', '3': '101100000', '4': '000110001',
    '5': '100110000', '6': '001110000', '7': '000100101', '8': '100100100', '9': '001100100',
    'A': '100001001', 'B': '001001001', 'C': '101001000', 'D': '000011001', 'E': '100011000',
    'F': '001011000', 'G': '000001101', 'H': '100001100', 'I': '001001100', 'J': '000011100',
    'K': '100000011', 'L': '001000011', 'M': '101000010', 'N': '000010011', 'O': '100010010',
    'P': '001010010', 'Q': '000000111', 'R': '100000110', 'S': '001000110', 'T': '000010110',
    'U': '110000001', 'V': '011000001', 'W': '111000000', 'X': '010010001', 'Y': '110010000',
    'Z': '011010000', '-': '010000101', '.': '110000100', ' ': '011000100',
    '$': '010101000', '/': '010100010', '+': '010001010', '%': '000101010', '*': '010010100'
  };

  function code39Bars(value) {
    var str = '*' + String(value).toUpperCase().replace(/[^0-9A-Z\-. ]/g, '') + '*';
    var bars = [];
    var total = 0;
    for (var c = 0; c < str.length; c++) {
      var p = C39[str[c]];
      if (!p) continue;
      for (var i = 0; i < 9; i++) {
        var w = p[i] === '1' ? 2.6 : 1;
        if (i % 2 === 0) bars.push({ x: total, w: w });
        total += w;
      }
      total += 1;
    }
    return { bars: bars, total: total };
  }

  function barcodeSVG(value, h) {
    var r = code39Bars(value);
    var s = '';
    r.bars.forEach(function (b) {
      s += '<rect x="' + b.x.toFixed(2) + '" y="0" width="' + b.w.toFixed(2) + '" height="' + h + '"/>';
    });
    return '<svg viewBox="0 0 ' + r.total.toFixed(2) + ' ' + h + '" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true"><g fill="#16161a">' + s + '</g></svg>';
  }

  /* ---------------- QR ---------------- */

  function qrSVG(text) {
    try {
      var qr = qrcode(0, 'L');
      qr.addData(text, 'Byte');
      qr.make();
      var n = qr.getModuleCount();
      var path = '';
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (qr.isDark(r, c)) path += 'M' + c + ' ' + r + 'h1v1h-1z';
        }
      }
      return '<svg viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" role="img" aria-label="공유 링크 QR"><rect width="' + n + '" height="' + n + '" fill="#ffffff"/><path d="' + path + '" fill="#16161a"/></svg>';
    } catch (e) {
      return '';
    }
  }

  /* ---------------- tear edge ---------------- */

  function tearSVG() {
    var w = 100, teeth = 84, step = w / teeth;
    var d = 'M0 0 H' + w;
    for (var i = teeth; i >= 0; i--) {
      var x = (i * step).toFixed(2);
      var y = (i % 2 === 0) ? 0 : 6;
      d += ' L' + x + ' ' + y;
    }
    return '<svg class="paper-edge" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '" fill="#f4f1e8"/></svg>';
  }

  /* ---------------- render: controls ---------------- */

  var slidersEl = $('#sliders');
  var presetsEl = $('#presets');
  var nameInput = $('#nameInput');

  function countOf(i) {
    var p = currentPeriod(i);
    return Math.round(state.values[i] / p.f);
  }

  function annualNote(i) {
    var it = MODES[state.mode].items[i];
    var p = currentPeriod(i);
    if (p.f === 1) return '';
    return '연 ' + fmt(state.values[i]) + it.unit;
  }

  function position(i) {
    var p = currentPeriod(i);
    var span = p.max - p.min;
    return span > 0 ? (countOf(i) - p.min) / span : 0;
  }

  function renderControls(full) {
    var mode = MODES[state.mode];
    $$('.mode').forEach(function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-mode') === state.mode ? 'true' : 'false');
    });

    if (full) {
      slidersEl.innerHTML = mode.items.map(function (it, i) {
        var p = currentPeriod(i);
        var n = countOf(i);
        var seg = it.periods.length > 1 ? '<div class="seg" role="group" aria-label="' + it.label + ' 주기">' + it.periods.map(function (pp) {
          var on = state.periods[i] === pp.k;
          return '<button class="seg-btn" type="button" data-i="' + i + '" data-p="' + pp.k + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + PERIODS[pp.k].label + '</button>';
        }).join('') + '</div>' : '<span class="seg-single">' + (periodOf(it, it.def.p) ? PERIODS[it.def.p].label : '') + '</span>';
        return '' +
          '<div class="slider">' +
            '<div class="slider-top">' +
              '<span class="slider-name">' + it.label + '</span>' +
              '<span class="slider-val"><b data-val="' + i + '">' + fmt(n) + '</b><span data-unit="' + i + '">' + (p.unit || it.unit) + '</span></span>' +
            '</div>' +
            '<div class="slider-sub">' +
              seg +
              '<span class="slider-year" data-year="' + i + '">' + annualNote(i) + '</span>' +
            '</div>' +
            '<input type="range" min="' + p.min + '" max="' + p.max + '" step="' + p.step + '" value="' + n + '" ' +
              'data-i="' + i + '" aria-label="' + it.label + ' 횟수" style="--p:' + position(i).toFixed(4) + '">' +
          '</div>';
      }).join('');

      presetsEl.innerHTML = '<span>프리셋</span>' + mode.presets.map(function (p, i) {
        return '<button class="chip" type="button" data-preset="' + i + '">' + p.name + '</button>';
      }).join('');
    } else {
      mode.items.forEach(function (it, i) {
        var p = currentPeriod(i);
        var n = countOf(i);
        var valEl = slidersEl.querySelector('[data-val="' + i + '"]');
        var unitEl = slidersEl.querySelector('[data-unit="' + i + '"]');
        var yearEl = slidersEl.querySelector('[data-year="' + i + '"]');
        var rng = slidersEl.querySelector('input[data-i="' + i + '"]');
        if (valEl) valEl.textContent = fmt(n);
        if (unitEl) unitEl.textContent = p.unit || it.unit;
        if (yearEl) yearEl.textContent = annualNote(i);
        if (rng) { rng.value = n; rng.style.setProperty('--p', position(i).toFixed(4)); }
      });
    }
  }

  function setMode(mode) {
    if (MODES[mode] === undefined) return;
    applyDefaults(mode);
    renderControls(true);
  }

  function setPeriod(i, k) {
    var it = MODES[state.mode].items[i];
    var p = periodOf(it, k);
    if (!p) return;
    var n = Math.round(state.values[i] / p.f);
    if (n === 0 && state.values[i] > 0) n = 1;
    n = clamp(n, p.min, p.max);
    state.periods[i] = k;
    state.values[i] = n * p.f;
    renderControls(true);
    var btn = slidersEl.querySelector('.seg-btn[data-i="' + i + '"][data-p="' + k + '"]');
    if (btn) { try { btn.focus({ preventScroll: true }); } catch (e) { btn.focus(); } }
  }

  function onSliderInput(e) {
    var el = e.target;
    if (!el.matches('input[type="range"]')) return;
    var i = +el.getAttribute('data-i');
    var p = currentPeriod(i);
    var n = +el.value;
    state.values[i] = n * p.f;
    el.style.setProperty('--p', ((n - p.min) / (p.max - p.min || 1)).toFixed(4));
    var valEl = slidersEl.querySelector('[data-val="' + i + '"]');
    if (valEl) valEl.textContent = fmt(n);
    var yearEl = slidersEl.querySelector('[data-year="' + i + '"]');
    if (yearEl) yearEl.textContent = annualNote(i);
  }

  /* ---------------- render: paper ---------------- */

  var paperEl = $('#paper');
  var paperClip = $('#paperClip');

  var ICON = '<svg viewBox="0 0 24 28" fill="none"><path d="M3.5 2.5h17v22.2l-2.8-1.7-2.7 1.7-2.5-1.7-2.5 1.7-2.7-1.7-2.8 1.7z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M7.5 8h9M7.5 12h9M7.5 16h5.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function renderPaper(d) {
    var rows = d.items.map(function (it) {
      return '' +
        '<li class="r-item">' +
          '<div class="r-item-name">' + esc(it.name) + '</div>' +
          '<div class="r-item-amt">' + fmt(it.amount) + '</div>' +
          '<div class="r-item-calc">' + fmt(it.qty) + it.unit + ' x ' + fmt(it.price) + '</div>' +
        '</li>';
    }).join('');

    paperEl.innerHTML = '' +
      '<div class="r-head">' +
        '<div class="r-mark">' + ICON + '</div>' +
        '<h2 class="r-title">내 돈 내고 일한 영수증</h2>' +
        '<p class="r-sub">올해의 고생 결산서</p>' +
      '</div>' +
      '<div class="r-meta">' +
        '<div><span class="k">일련번호</span><span class="v">' + d.serial + '</span></div>' +
        '<div><span class="k">발행일</span><span class="v">' + d.date + '</span></div>' +
        '<div><span class="k">고객명</span><span class="v">' + esc(d.customer) + '</span></div>' +
        '<div><span class="k">업종</span><span class="v">' + d.modeName + '</span></div>' +
      '</div>' +
      '<div class="rule dash"></div>' +
      '<div class="r-thead"><span>품목</span><span>금액 (원)</span></div>' +
      '<ul class="r-items">' + rows + '</ul>' +
      '<div class="rule"></div>' +
      '<div class="r-sum"><span>소계</span><span>' + fmt(d.subtotal) + '</span></div>' +
      '<div class="r-sum muted"><span>' + d.empties[0] + '</span><span>0</span></div>' +
      '<div class="r-sum muted"><span>' + d.empties[1] + '</span><span>0</span></div>' +
      '<div class="r-total"><span class="k">올해의 고생 총액</span><span class="v">' + fmt(d.total) + '<small>원</small></span></div>' +
      '<div class="rule dash"></div>' +
      '<dl class="r-pay">' +
        '<div><dt>결제 수단</dt><dd>' + d.card + '</dd></div>' +
        '<div><dt>미수금</dt><dd>' + d.unpaid + '</dd></div>' +
        '<div><dt>받을 날</dt><dd>아직 없음</dd></div>' +
      '</dl>' +
      '<div class="rule"></div>' +
      '<div class="r-review"><span class="r-label">한 줄 평</span><p>' + esc(d.review) + '</p></div>' +
      '<div class="r-codes">' +
        '<div class="r-barcode">' + barcodeSVG(d.barcode, 44) + '<div class="num">' + d.barcode + '</div></div>' +
        '<div class="r-qr">' + qrSVG(shareURL()) + '</div>' +
      '</div>' +
      '<p class="r-thanks">올해도 수고하셨습니다.</p>' +
      '<p class="r-fine">본 영수증은 세금 계산서가 아닙니다.<br>환불은 2027년 1월 1일에 다시 시작됩니다.</p>' +
      '<div class="r-stamp"><span class="st-top">2026</span><span class="st-main">' + d.stamp + '</span><span class="st-bot">확인</span></div>' +
      tearSVG();
  }

  /* ---------------- audio ---------------- */

  var audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      audioCtx = new C();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playFeed(dur) {
    if (!soundOn) return;
    var ac = ensureAudio();
    if (!ac) return;
    var t0 = ac.currentTime;
    var len = Math.floor(ac.sampleRate * dur);
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var ch = buf.getChannelData(0);
    for (var i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

    var master = ac.createGain();
    master.gain.value = 0.9;
    master.connect(ac.destination);

    var src = ac.createBufferSource();
    src.buffer = buf;

    var hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 700;

    var bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 0.9;

    var chop = ac.createGain();
    chop.gain.value = 0.5;
    var lfo = ac.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 47;
    var lfoGain = ac.createGain();
    lfoGain.gain.value = 0.5;
    lfo.connect(lfoGain);
    lfoGain.connect(chop.gain);

    var env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(0.055, t0 + 0.1);
    env.gain.setValueAtTime(0.055, t0 + dur - 0.22);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur - 0.02);

    src.connect(hp);
    hp.connect(bp);
    bp.connect(chop);
    chop.connect(env);
    env.connect(master);

    lfo.start(t0);
    lfo.stop(t0 + dur);
    src.start(t0);
    src.stop(t0 + dur);

    // low motor hum
    var hum = ac.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.value = 96;
    var humLP = ac.createBiquadFilter();
    humLP.type = 'lowpass';
    humLP.frequency.value = 320;
    var humG = ac.createGain();
    humG.gain.setValueAtTime(0.0001, t0);
    humG.gain.exponentialRampToValueAtTime(0.016, t0 + 0.14);
    humG.gain.exponentialRampToValueAtTime(0.0001, t0 + dur - 0.04);
    hum.connect(humLP);
    humLP.connect(humG);
    humG.connect(master);
    hum.start(t0);
    hum.stop(t0 + dur);

    // tear-off click at the end
    var clickAt = t0 + dur - 0.16;
    var cLen = Math.floor(ac.sampleRate * 0.09);
    var cBuf = ac.createBuffer(1, cLen, ac.sampleRate);
    var cCh = cBuf.getChannelData(0);
    for (var k = 0; k < cLen; k++) cCh[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / cLen, 3);
    var cSrc = ac.createBufferSource();
    cSrc.buffer = cBuf;
    var cBp = ac.createBiquadFilter();
    cBp.type = 'bandpass';
    cBp.frequency.value = 3600;
    var cG = ac.createGain();
    cG.gain.value = 0.09;
    cSrc.connect(cBp);
    cBp.connect(cG);
    cG.connect(master);
    cSrc.start(clickAt);
  }

  /* ---------------- print flow ---------------- */

  var stage = $('#stage');
  var stageSide = $('#stageSide');
  var stageStatus = $('#stageStatus');
  var stageLed = $('#stageLed');
  var printerLed = $('#printerLed');
  var printerTxt = $('#printerTxt');
  var sideHeadline = $('#sideHeadline');
  var sideCopy = $('#sideCopy');
  var voteCopy = $('#voteCopy');
  var lastFocus = null;
  var printTimer = null;

  function countUp(el, target, ms) {
    if (reduced) { el.textContent = fmt(target) + '원'; return; }
    var start = performance.now();
    function tick(t) {
      var k = Math.min(1, (t - start) / ms);
      var e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(target * e)) + '원';
      if (k < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function openStage(instant) {
    if (printing) return;
    var d = computeData();
    lastData = d;
    renderPaper(d);

    stageSide.classList.remove('show');
    sideHeadline.innerHTML = '올해의 고생 총액<br><span id="totalNum">0원</span>';
    sideCopy.textContent = d.copy;
    voteCopy.textContent = d.vote;

    paperClip.style.transition = 'none';
    paperClip.style.height = '0px';
    paperClip.classList.remove('printing');

    stage.classList.add('open');
    stage.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    stage.scrollTop = 0;
    lastFocus = document.activeElement;

    var h = paperEl.offsetHeight + 8;

    // force a layout so the zero height lands before the transition starts
    void paperClip.offsetHeight;

    // next frame -> start the feed
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (instant || reduced) {
          paperClip.style.transition = 'none';
          paperClip.style.height = h + 'px';
          finishPrint(d, true);
          return;
        }
        printing = true;
        var unit = $('.print-unit');
        if (unit) unit.classList.add('printing');
        paperClip.classList.add('printing');
        stageStatus.textContent = '출력 중';
        stageLed.className = 'led on';
        printerLed.className = 'led on';
        printerTxt.textContent = 'Printing';
        var dur = 2.15;
        paperClip.style.transition = 'height ' + dur + 's cubic-bezier(.12,.42,.2,1)';
        paperClip.style.height = h + 'px';
        playFeed(dur);
        if (window.navigator.vibrate) { try { window.navigator.vibrate(18); } catch (e) {} }
        printTimer = setTimeout(function () { finishPrint(d); }, dur * 1000 + 120);
      });
    });
  }

  function finishPrint(d, instant) {
    printing = false;
    clearTimeout(printTimer);
    var unit = $('.print-unit');
    if (unit) unit.classList.remove('printing');
    paperClip.classList.remove('printing');
    stageStatus.textContent = '출력 완료';
    stageLed.className = 'led';
    printerLed.className = 'led';
    printerTxt.textContent = 'Standby';
    stageSide.classList.add('show');
    var el = $('#totalNum');
    if (el) {
      if (instant) el.textContent = fmt(d.total) + '원';
      else countUp(el, d.total, 900);
    }

    // keep the shareable url in the address bar
    try { history.replaceState(null, '', shareURL()); } catch (e) {}

    // on a phone, nudge the view so the buttons are visible
    if (window.innerWidth <= 980) {
      setTimeout(function () {
        var side = stageSide.getBoundingClientRect();
        if (side.top < window.innerHeight - 60) return;
        var target = stage.scrollTop + side.top - 72;
        stage.scrollTo({ top: Math.max(0, target), behavior: reduced ? 'auto' : 'smooth' });
      }, 320);
    }
  }

  function closeStage() {
    stage.classList.remove('open');
    stage.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    printing = false;
    clearTimeout(printTimer);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------------- toast ---------------- */

  var toastEl = $('#toast');
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  /* ---------------- copy ---------------- */

  function shareText(d) {
    return '내 돈 내고 일한 영수증\n' +
      '올해의 고생 총액 ' + fmt(d.total) + '원\n' +
      '결제 수단: ' + d.card + '\n' +
      '한 줄 평: ' + d.review + '\n\n' +
      '야근에 커피값까지 모아 지잉 뽑아줌\n' + shareURL();
  }

  function copyLink() {
    var d = lastData || computeData();
    var text = shareText(d);
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast('링크를 복사했습니다'); } catch (e) { toast('복사가 안 됩니다. 주소창을 길게 눌러 주세요'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('링크를 복사했습니다'); }, fallback);
    } else {
      fallback();
    }
  }

  /* ---------------- canvas export ---------------- */

  var SANS_STACK = '"Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif';
  var MONO_STACK = '"IBM Plex Mono", "Pretendard Variable", "Noto Sans Mono", monospace';

  function sans(w, s) { return w + ' ' + s + 'px ' + SANS_STACK; }
  function mono(w, s) { return w + ' ' + s + 'px ' + MONO_STACK; }

  function trackedWidth(ctx, text, tracking) {
    var w = 0;
    for (var i = 0; i < text.length; i++) w += ctx.measureText(text[i]).width + (i < text.length - 1 ? tracking : 0);
    return w;
  }

  function drawTracked(ctx, text, x, y, tracking, align) {
    var w = trackedWidth(ctx, text, tracking);
    var cx = align === 'center' ? x - w / 2 : (align === 'right' ? x - w : x);
    for (var i = 0; i < text.length; i++) {
      ctx.fillText(text[i], cx, y);
      cx += ctx.measureText(text[i]).width + tracking;
    }
    return w;
  }

  function wrapLines(ctx, text, maxW) {
    var words = text.split(' ');
    var lines = [];
    var cur = '';
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width <= maxW) {
        cur = test;
      } else {
        if (cur) lines.push(cur);
        if (ctx.measureText(w).width > maxW) {
          var chunk = '';
          for (var c = 0; c < w.length; c++) {
            if (ctx.measureText(chunk + w[c]).width > maxW) { lines.push(chunk); chunk = w[c]; }
            else chunk += w[c];
          }
          cur = chunk;
        } else {
          cur = w;
        }
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  var COL = {
    paper: '#f4f1e8',
    ink: '#1b1b1f',
    soft: '#3c3a35',
    mut: '#8d887c',
    accent: '#c0402a'
  };

  /* 캔버스는 화면과 같은 비율로 그립니다. 기준 폭 337px(종이 폭)에 화면 CSS 값을 그대로 쓰고,
     최종 폭에 맞춰 한 번에 확대합니다. 그래야 저장한 이미지가 화면과 똑같이 나옵니다. */
  var DW = 337;

  function drawContent(ctx, x, y, w, d) {
    var k = w / DW;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);

    var padX = 22;
    var cx = DW / 2;
    var left = padX;
    var right = DW - padX;
    var innerW = right - left;
    var cursor = 26;

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';

    function hair(yy, alpha) {
      ctx.save();
      ctx.strokeStyle = 'rgba(22,22,26,' + (alpha || 0.16) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, yy + 0.5);
      ctx.lineTo(right, yy + 0.5);
      ctx.stroke();
      ctx.restore();
    }

    // ---- head
    ctx.strokeStyle = COL.ink;
    ctx.lineJoin = 'round';
    ctx.save();
    ctx.translate(cx - 9, cursor - 2);
    ctx.scale(0.75, 0.75);
    ctx.lineWidth = 1.9;
    ctx.stroke(new Path2D('M3.5 2.5h17v22.2l-2.8-1.7-2.7 1.7-2.5-1.7-2.5 1.7-2.7-1.7-2.8 1.7z'));
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7.5, 8); ctx.lineTo(16.5, 8);
    ctx.moveTo(7.5, 12); ctx.lineTo(16.5, 12);
    ctx.moveTo(7.5, 16); ctx.lineTo(13, 16);
    ctx.stroke();
    ctx.restore();
    cursor += 28;

    ctx.fillStyle = COL.ink;
    ctx.font = sans(760, 17);
    ctx.textAlign = 'center';
    ctx.fillText('내 돈 내고 일한 영수증', cx, cursor + 10);
    cursor += 28;
    ctx.fillStyle = COL.mut;
    ctx.font = mono(400, 8.5);
    drawTracked(ctx, '올해의 고생 결산서', cx, cursor, 2, 'center');
    cursor += 22;

    // ---- meta
    var rows = [
      ['일련번호', d.serial],
      ['발행일', d.date],
      ['고객명', d.customer],
      ['업종', d.modeName]
    ];
    rows.forEach(function (r) {
      cursor += 14;
      ctx.fillStyle = COL.mut;
      ctx.font = mono(400, 9);
      ctx.textAlign = 'left';
      ctx.fillText(r[0], left, cursor);
      ctx.fillStyle = COL.soft;
      ctx.font = mono(400, 10);
      ctx.textAlign = 'right';
      ctx.fillText(r[1], right, cursor);
      ctx.textAlign = 'left';
      cursor += 1;
    });

    cursor += 15;
    hair(cursor, 0.26);
    cursor += 15;

    // ---- table head
    ctx.fillStyle = COL.mut;
    ctx.font = mono(400, 8.5);
    ctx.textAlign = 'left';
    drawTracked(ctx, '품목', left, cursor, 1.2);
    ctx.textAlign = 'right';
    drawTracked(ctx, '금액 (원)', right, cursor, 1.2, 'right');
    ctx.textAlign = 'left';
    cursor += 12;

    // ---- items
    d.items.forEach(function (it) {
      cursor += 13;
      ctx.fillStyle = COL.ink;
      ctx.font = sans(560, 12);
      ctx.textAlign = 'left';
      ctx.fillText(it.name, left, cursor);
      ctx.font = mono(500, 12);
      ctx.textAlign = 'right';
      ctx.fillText(fmt(it.amount), right, cursor);
      ctx.textAlign = 'left';
      cursor += 12;
      ctx.fillStyle = COL.mut;
      ctx.font = mono(400, 9);
      ctx.fillText(fmt(it.qty) + it.unit + ' x ' + fmt(it.price), left, cursor);
      cursor += 4;
    });

    cursor += 12;
    hair(cursor, 0.16);
    cursor += 20;

    // ---- sums
    function sumRow(kk, vv, faint) {
      ctx.font = mono(400, faint ? 9.5 : 10.5);
      ctx.fillStyle = faint ? COL.mut : COL.soft;
      ctx.textAlign = 'left';
      ctx.fillText(kk, left, cursor);
      ctx.textAlign = 'right';
      ctx.fillText(vv, right, cursor);
      ctx.textAlign = 'left';
      cursor += faint ? 13 : 15;
    }
    sumRow('소계', fmt(d.subtotal));
    sumRow(d.empties[0], '0', true);
    sumRow(d.empties[1], '0', true);

    // ---- total
    cursor += 4;
    ctx.strokeStyle = 'rgba(22,22,26,.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, cursor + 0.5);
    ctx.lineTo(right, cursor + 0.5);
    ctx.stroke();
    cursor += 18;
    ctx.fillStyle = COL.ink;
    ctx.font = sans(700, 11.5);
    ctx.textAlign = 'left';
    ctx.fillText('올해의 고생 총액', left, cursor);
    ctx.font = mono(600, 21);
    ctx.textAlign = 'right';
    ctx.fillText(fmt(d.total), right - 11, cursor + 1);
    ctx.font = mono(500, 11);
    ctx.fillText('원', right, cursor + 1);
    ctx.textAlign = 'left';
    cursor += 14;

    hair(cursor, 0.26);
    cursor += 16;

    // ---- payment
    var pays = [
      ['결제 수단', d.card],
      ['미수금', d.unpaid],
      ['받을 날', '아직 없음']
    ];
    pays.forEach(function (p) {
      cursor += 12;
      ctx.fillStyle = COL.mut;
      ctx.font = mono(400, 8.5);
      ctx.textAlign = 'left';
      ctx.fillText(p[0], left, cursor);
      ctx.fillStyle = COL.soft;
      ctx.font = sans(400, 10.5);
      ctx.textAlign = 'right';
      ctx.fillText(p[1], right, cursor);
      ctx.textAlign = 'left';
      cursor += 2;
    });

    cursor += 12;
    hair(cursor, 0.16);
    cursor += 17;

    // ---- review
    ctx.fillStyle = COL.mut;
    ctx.font = mono(400, 8.5);
    drawTracked(ctx, '한 줄 평', left, cursor, 1.4);
    cursor += 15;
    ctx.fillStyle = COL.ink;
    ctx.font = sans(560, 12.5);
    var lines = wrapLines(ctx, d.review, innerW);
    lines.forEach(function (l) {
      ctx.fillText(l, left, cursor);
      cursor += 20;
    });

    cursor += 16;

    // ---- codes
    var codeTop = cursor;
    var bcH = 44;
    var qrSize = 72;
    var bcW = innerW - qrSize - 16;
    var bc = code39Bars(d.barcode);
    var sx = bcW / bc.total;
    ctx.fillStyle = COL.ink;
    bc.bars.forEach(function (b) {
      ctx.fillRect(left + b.x * sx, codeTop, Math.max(0.7, b.w * sx), bcH);
    });
    ctx.fillStyle = COL.mut;
    ctx.font = mono(400, 8);
    drawTracked(ctx, d.barcode, left + bcW / 2, codeTop + bcH + 11, 2, 'center');

    drawQRCanvas(ctx, right - qrSize, codeTop, qrSize, shareURL());

    cursor = codeTop + bcH + 32;

    // ---- thanks
    ctx.textAlign = 'center';
    ctx.fillStyle = COL.soft;
    ctx.font = sans(400, 10.5);
    ctx.fillText('올해도 수고하셨습니다.', cx, cursor);
    cursor += 19;
    ctx.fillStyle = COL.mut;
    ctx.font = mono(400, 8);
    ctx.fillText('본 영수증은 세금 계산서가 아닙니다.', cx, cursor);
    cursor += 14;
    ctx.fillText('환불은 2027년 1월 1일에 다시 시작됩니다.', cx, cursor);
    ctx.textAlign = 'left';

    // ---- stamp (종이 아래쪽 여백에)
    drawStamp(ctx, right - 15 - 31, cursor + 14 + 31, 31, d.stamp);
    cursor += 14 + 62;

    ctx.restore();
    return (cursor + 6) * k;
  }

  function drawStamp(ctx, cx, cy, r, text) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-11 * Math.PI / 180);
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = COL.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COL.accent;
    ctx.textAlign = 'center';
    ctx.font = mono(400, 6);
    drawTracked(ctx, '2026', 0, -r + 12, 1, 'center');
    ctx.font = sans(800, 11);
    ctx.fillText(text, 0, 4);
    ctx.font = mono(400, 5);
    drawTracked(ctx, '확인', 0, r - 6, 0.8, 'center');
    ctx.restore();
    ctx.textAlign = 'left';
  }

  function paperPath(ctx, x, y, w, h) {
    var r = 3;
    var teeth = 56;
    var tw = w / teeth;
    var tear = 8;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - tear);
    for (var i = teeth; i >= 0; i--) {
      ctx.lineTo(x + i * tw, y + h - (i % 2 === 0 ? tear : 0));
    }
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawPaperBody(ctx, x, y, w, h) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 52;
    ctx.shadowOffsetY = 28;
    ctx.fillStyle = COL.paper;
    paperPath(ctx, x, y, w, h);
    ctx.fill();
    ctx.restore();

    ctx.save();
    paperPath(ctx, x, y, w, h);
    ctx.clip();
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(255,255,255,.62)');
    g.addColorStop(.3, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(203,192,166,.24)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  function drawQRCanvas(ctx, x, y, size, text) {
    try {
      var qr = qrcode(0, 'L');
      qr.addData(text, 'Byte');
      qr.make();
      var n = qr.getModuleCount();
      var cell = size / n;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = COL.ink;
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (qr.isDark(r, c)) ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    } catch (e) {}
  }

  function noiseTile(size, alpha) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var cx = c.getContext('2d');
    var img = cx.createImageData(size, size);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = Math.random() * alpha;
    }
    cx.putImageData(img, 0, 0);
    return c;
  }

  async function exportPNG() {
    var d = lastData || computeData();
    var W = 1080, H = 1920;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');

    // fonts
    var allText = ['내 돈 내고 일한 영수증 올해의 고생 결산서 일련번호 발행일 고객명 업종 품목 금액 원 소계 웃음 면세 눈치 봉사료 올해의 고생 총액 결제 수단 미수금 받을 날 아직 없음 한 줄 평 올해도 수고하셨습니다 본 세금 계산서가 아닙니다 환불은 7월 일에 다시 시작됩니다 수고했음 확인 ' + d.customer + ' ' + d.review + ' ' + d.card + ' ' + d.unpaid + ' ' + d.items.map(function (i) { return i.name + i.unit; }).join(' ')].join(' ');
    try {
      await document.fonts.ready;
      await Promise.all([
        document.fonts.load(sans(400, 13), allText),
        document.fonts.load(sans(500, 13), allText),
        document.fonts.load(sans(600, 13), allText),
        document.fonts.load(sans(700, 13), allText),
        document.fonts.load(sans(760, 13), allText),
        document.fonts.load(mono(400, 13), '0123456789'),
        document.fonts.load(mono(500, 13), '0123456789'),
        document.fonts.load(mono(600, 13), '0123456789')
      ]);
    } catch (e) {}

    // background
    ctx.fillStyle = '#0b0b0c';
    ctx.fillRect(0, 0, W, H);
    var vg = ctx.createRadialGradient(W / 2, H * 0.34, 40, W / 2, H * 0.34, H * 0.78);
    vg.addColorStop(0, 'rgba(46,42,36,.55)');
    vg.addColorStop(0.55, 'rgba(24,23,21,.28)');
    vg.addColorStop(1, 'rgba(11,11,12,0)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    // grain
    var tile = noiseTile(180, 26);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = ctx.createPattern(tile, 'repeat');
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // header
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6b6b66';
    ctx.font = mono(400, 20);
    drawTracked(ctx, '2026년 결산', W / 2, 120, 5, 'center');
    ctx.fillStyle = '#f2f1ec';
    ctx.font = sans(760, 62);
    ctx.fillText('내 돈 내고 일한 영수증', W / 2, 198);
    ctx.fillStyle = '#8d887c';
    ctx.font = mono(400, 19);
    drawTracked(ctx, '올해의 고생 결산서', W / 2, 240, 4, 'center');

    var pw = 800;
    var layer = document.createElement('canvas');
    layer.width = Math.ceil(pw);
    layer.height = 3200;
    var lctx = layer.getContext('2d');
    var natural = drawContent(lctx, 0, 0, pw, d);

    var top = 272;
    var maxH = 1560;
    var scale = Math.min(1, maxH / natural);
    var finalH = natural * scale;
    var py = top + Math.max(0, (maxH - finalH) / 2);

    ctx.save();
    ctx.translate(W / 2, py);
    ctx.scale(scale, scale);
    ctx.translate(-pw / 2, 0);
    drawPaperBody(ctx, 0, 0, pw, natural);
    ctx.drawImage(layer, 0, 0, pw, natural, 0, 0, pw, natural);
    ctx.restore();

    // footer
    var url = 'ajh080808-stack.github.io/my-2026-receipt';
    ctx.fillStyle = '#55554f';
    ctx.font = mono(400, 17);
    drawTracked(ctx, url, W / 2, 1878, 2.5, 'center');

    var blob = await new Promise(function (res) { cv.toBlob(res, 'image/png'); });
    if (!blob) { toast('이미지를 만들지 못했습니다'); return; }
    var a = document.createElement('a');
    var objUrl = URL.createObjectURL(blob);
    a.href = objUrl;
    a.download = '내-돈-내고-일한-영수증-' + d.serial + '.png';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(objUrl);
      a.remove();
    }, 1500);
    toast('이미지를 저장했습니다');
  }

  /* ---------------- events ---------------- */

  document.addEventListener('click', function (e) {
    var modeBtn = e.target.closest ? e.target.closest('.mode') : null;
    if (modeBtn) { setMode(modeBtn.getAttribute('data-mode')); return; }

    var segBtn = e.target.closest ? e.target.closest('.seg-btn') : null;
    if (segBtn) {
      setPeriod(+segBtn.getAttribute('data-i'), segBtn.getAttribute('data-p'));
      return;
    }

    var chip = e.target.closest ? e.target.closest('.chip') : null;
    if (chip) {
      var p = MODES[state.mode].presets[+chip.getAttribute('data-preset')];
      if (p) {
        var items = MODES[state.mode].items;
        p.v.forEach(function (annual, i) {
          var it = items[i];
          var fit = fromAnnual(it, annual);
          var pp = periodOf(it, fit.k);
          state.periods[i] = fit.k;
          state.values[i] = fit.n * pp.f;
        });
        renderControls(true);
      }
      return;
    }
  });

  slidersEl.addEventListener('input', onSliderInput);

  nameInput.addEventListener('input', function () {
    state.name = nameInput.value.slice(0, 12);
    $('#nameMeta').textContent = state.name.trim() ? '영수증에 이 이름이 찍힙니다' : '실명 아니어도 됩니다';
  });

  $('#printBtn').addEventListener('click', function () { openStage(false); });
  $('#closeBtn').addEventListener('click', closeStage);
  $('#againBtn').addEventListener('click', function () {
    stageSide.classList.remove('show');
    paperClip.style.transition = 'none';
    paperClip.style.height = '0px';
    stage.scrollTop = 0;
    setTimeout(function () { openStage(false); }, 60);
  });
  $('#saveBtn').addEventListener('click', exportPNG);
  $('#copyBtn').addEventListener('click', copyLink);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && stage.classList.contains('open')) closeStage();
    if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === $('#printBtn')) {
      e.preventDefault();
      openStage(false);
    }
  });

  function setSound(on) {
    soundOn = on;
    ['#soundBtn', '#soundBtn2'].forEach(function (sel) {
      var b = $(sel);
      if (b) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var l1 = $('#soundLabel'), l2 = $('#soundLabel2');
    if (l1) l1.textContent = on ? '소리 켜짐' : '소리 꺼짐';
    if (l2) l2.textContent = on ? '소리 켜짐' : '소리 꺼짐';
    try { localStorage.setItem('receipt-sound', on ? '1' : '0'); } catch (e) {}
  }
  $('#soundBtn').addEventListener('click', function () { setSound(!soundOn); });
  $('#soundBtn2').addEventListener('click', function () { setSound(!soundOn); });

  /* ---------------- boot ---------------- */

  function boot() {
    try {
      var s = localStorage.getItem('receipt-sound');
      if (s === '0') soundOn = false;
    } catch (e) {}
    setSound(soundOn);

    var fromURL = loadFromURL();
    if (!fromURL) {
      applyDefaults('worker');
    }
    if (state.name) nameInput.value = state.name;

    renderControls(true);

    if (fromURL) {
      $('#sharedNote').classList.add('show');
      $('#myOwnBtn').addEventListener('click', function () {
        state.name = '';
        nameInput.value = '';
        applyDefaults(state.mode);
        renderControls(true);
        $('#sharedNote').classList.remove('show');
        history.replaceState(null, '', location.pathname);
      });
      // show the friend's receipt straight away
      setTimeout(function () { openStage(true); }, 260);
    }

    document.documentElement.classList.add('ready');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  // small hook for automated checks
  window.__receipt = {
    open: openStage,
    data: computeData,
    export: exportPNG,
    state: state
  };
})();
