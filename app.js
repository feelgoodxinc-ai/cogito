// === 유틸리티 함수 ===

/** 숫자를 한국 원화 형식으로 포맷 */
function formatKRW(num) {
  if (isNaN(num) || num === null) return '0원';
  const rounded = Math.round(num);
  return rounded.toLocaleString('ko-KR') + '원';
}

/** 입력값에서 숫자만 추출 */
function parseAmount(str) {
  if (!str) return 0;
  return parseInt(str.replace(/[^0-9]/g, ''), 10) || 0;
}

/** 입력 필드에 천 단위 콤마 자동 적용 */
function formatInputComma(input) {
  const val = input.value.replace(/[^0-9]/g, '');
  if (val === '') {
    input.value = '';
    return;
  }
  input.value = parseInt(val, 10).toLocaleString('ko-KR');
}

// 모든 금액 입력 필드에 콤마 자동 적용
document.querySelectorAll('input[inputmode="numeric"]').forEach(input => {
  input.addEventListener('input', () => formatInputComma(input));
  // Enter 키로 계산 실행
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const section = input.closest('.calculator');
      const btn = section.querySelector('.calc-btn');
      if (btn) btn.click();
    }
  });
});


// === 탭 전환 ===
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.calculator').forEach(c => c.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.tab).classList.add('active');
  });
});


// === 부가가치세 계산기 ===
(() => {
  let mode = 'supply'; // 'supply' or 'total'

  document.querySelectorAll('#vat .mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#vat .mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.mode;

      const label = document.getElementById('vat-input-label');
      label.textContent = mode === 'supply' ? '공급가액 (부가세 별도)' : '합계금액 (부가세 포함)';
    });
  });

  document.getElementById('vat-calc-btn').addEventListener('click', () => {
    const amount = parseAmount(document.getElementById('vat-amount').value);
    if (amount === 0) return;

    let supply, tax, total;

    if (mode === 'supply') {
      supply = amount;
      tax = Math.round(supply * 0.1);
      total = supply + tax;
    } else {
      total = amount;
      supply = Math.round(total / 1.1);
      tax = total - supply;
    }

    document.getElementById('vat-supply').textContent = formatKRW(supply);
    document.getElementById('vat-tax').textContent = formatKRW(tax);
    document.getElementById('vat-total').textContent = formatKRW(total);
    document.getElementById('vat-result').style.display = 'block';
  });
})();


// === 종합소득세 계산기 ===
(() => {
  /**
   * 종합소득세 세율표 (2024년 귀속)
   * [한도, 세율, 누진공제]
   */
  const TAX_BRACKETS = [
    [14000000,    0.06, 0],
    [50000000,    0.15, 1260000],
    [88000000,    0.24, 5760000],
    [150000000,   0.35, 15440000],
    [300000000,   0.38, 19940000],
    [500000000,   0.40, 25940000],
    [1000000000,  0.42, 35940000],
    [Infinity,    0.45, 65940000],
  ];

  function calcIncomeTax(taxBase) {
    if (taxBase <= 0) return { tax: 0, rate: 0 };
    for (const [limit, rate, deduction] of TAX_BRACKETS) {
      if (taxBase <= limit) {
        return {
          tax: Math.round(taxBase * rate - deduction),
          rate: rate * 100,
        };
      }
    }
    return { tax: 0, rate: 0 };
  }

  document.getElementById('income-calc-btn').addEventListener('click', () => {
    const revenue = parseAmount(document.getElementById('income-revenue').value);
    const expense = parseAmount(document.getElementById('income-expense').value);
    const deduction = parseAmount(document.getElementById('income-deduction').value);

    if (revenue === 0) return;

    const incomeAmount = Math.max(0, revenue - expense);
    const taxBase = Math.max(0, incomeAmount - deduction);
    const { tax, rate } = calcIncomeTax(taxBase);
    const localTax = Math.round(tax * 0.1);
    const totalTax = tax + localTax;

    document.getElementById('income-total-revenue').textContent = formatKRW(revenue);
    document.getElementById('income-total-expense').textContent = formatKRW(expense);
    document.getElementById('income-amount').textContent = formatKRW(incomeAmount);
    document.getElementById('income-total-deduction').textContent = formatKRW(deduction);
    document.getElementById('income-taxbase').textContent = formatKRW(taxBase);
    document.getElementById('income-rate').textContent = rate + '%';
    document.getElementById('income-tax').textContent = formatKRW(tax);
    document.getElementById('income-local-tax').textContent = formatKRW(localTax);
    document.getElementById('income-total-tax').textContent = formatKRW(totalTax);
    document.getElementById('income-result').style.display = 'block';
  });
})();


// === 원천징수 계산기 ===
(() => {
  let calcMode = 'gross'; // 'gross' or 'net'

  // 모드 토글
  document.querySelectorAll('#withholding .mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#withholding .mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      calcMode = btn.dataset.mode;

      const label = document.getElementById('wh-input-label');
      label.textContent = calcMode === 'gross' ? '총 지급액' : '실수령액';
    });
  });

  /**
   * 원천징수 유형별 세율
   * @returns { incomeTaxRate, localTaxRate, label, isDaily }
   */
  function getWhRates() {
    const type = document.querySelector('input[name="wh-type"]:checked').value;
    switch (type) {
      case 'freelancer':
        return { incomeTaxRate: 0.03, localTaxRate: 0.003, label: '소득세 (3%)', isDaily: false };
      case 'other-income':
        return { incomeTaxRate: 0.08, localTaxRate: 0.008, label: '소득세 (8%)', isDaily: false };
      case 'daily':
        return { incomeTaxRate: 0, localTaxRate: 0, label: '소득세', isDaily: true };
      case 'interest':
        return { incomeTaxRate: 0.14, localTaxRate: 0.014, label: '소득세 (14%)', isDaily: false };
      default:
        return { incomeTaxRate: 0.03, localTaxRate: 0.003, label: '소득세 (3%)', isDaily: false };
    }
  }

  /**
   * 일용직 원천징수 계산
   * 일급 - 15만원(근로소득공제) = 과세소득
   * 과세소득 × 6% = 산출세액
   * 산출세액 × 45%(=1-55% 세액공제) = 소득세
   * 소득세 × 10% = 지방소득세
   */
  function calcDailyTax(dailyWage) {
    const taxableIncome = Math.max(0, dailyWage - 150000);
    const computedTax = Math.round(taxableIncome * 0.06);
    const incomeTax = Math.round(computedTax * 0.45);
    const localTax = Math.round(incomeTax * 0.1);
    return { incomeTax, localTax };
  }

  document.getElementById('wh-calc-btn').addEventListener('click', () => {
    const inputAmount = parseAmount(document.getElementById('wh-amount').value);
    if (inputAmount === 0) return;

    const { incomeTaxRate, localTaxRate, label, isDaily } = getWhRates();

    let gross, incomeTax, localTax, totalTax, net;

    if (isDaily) {
      if (calcMode === 'gross') {
        gross = inputAmount;
        const dailyResult = calcDailyTax(gross);
        incomeTax = dailyResult.incomeTax;
        localTax = dailyResult.localTax;
      } else {
        // 역산: 실수령액 → 총 지급액 (반복 근사)
        // 일용직은 비선형이라 간단히 역산
        let testGross = inputAmount;
        for (let i = 0; i < 100; i++) {
          const result = calcDailyTax(testGross);
          const testNet = testGross - result.incomeTax - result.localTax;
          if (Math.abs(testNet - inputAmount) < 1) break;
          testGross = testGross + (inputAmount - testNet);
        }
        gross = Math.round(testGross);
        const dailyResult = calcDailyTax(gross);
        incomeTax = dailyResult.incomeTax;
        localTax = dailyResult.localTax;
      }
      totalTax = incomeTax + localTax;
      net = gross - totalTax;

      document.getElementById('wh-income-tax-label').textContent = '소득세 (일용직)';
    } else {
      const totalRate = incomeTaxRate + localTaxRate;

      if (calcMode === 'gross') {
        gross = inputAmount;
        incomeTax = Math.round(gross * incomeTaxRate);
        localTax = Math.round(gross * localTaxRate);
        totalTax = incomeTax + localTax;
        net = gross - totalTax;
      } else {
        // 역산: 실수령액 → 총 지급액
        net = inputAmount;
        gross = Math.round(net / (1 - totalRate));
        incomeTax = Math.round(gross * incomeTaxRate);
        localTax = Math.round(gross * localTaxRate);
        totalTax = incomeTax + localTax;
        net = gross - totalTax;
      }
      document.getElementById('wh-income-tax-label').textContent = label;
    }

    document.getElementById('wh-gross').textContent = formatKRW(gross);
    document.getElementById('wh-income-tax').textContent = formatKRW(incomeTax);
    document.getElementById('wh-local-tax').textContent = formatKRW(localTax);
    document.getElementById('wh-total-tax').textContent = formatKRW(totalTax);
    document.getElementById('wh-net').textContent = formatKRW(net);
    document.getElementById('wh-result').style.display = 'block';
  });
})();


// === 4대보험 계산기 ===
(() => {
  /**
   * 2024년 기준 4대보험 요율
   * 국민연금: 9% (사업주 4.5%, 근로자 4.5%) - 상한 590만원
   * 건강보험: 7.09% (각 3.545%)
   * 장기요양: 건강보험료의 12.95% (각 50%)
   * 고용보험: 1.8% (사업주 0.9%, 근로자 0.9%)
   */
  const RATES = {
    nps: 0.045,         // 국민연금 (각 4.5%)
    npsMax: 5900000,    // 국민연금 상한 기준소득월액
    health: 0.03545,    // 건강보험 (각 3.545%)
    ltcRate: 0.1295,    // 장기요양 = 건강보험료의 12.95%
    empIns: 0.009,      // 고용보험 (각 0.9%)
  };

  document.getElementById('ins-calc-btn').addEventListener('click', () => {
    const salary = parseAmount(document.getElementById('ins-salary').value);
    if (salary === 0) return;

    // 국민연금 (상한 적용)
    const npsBase = Math.min(salary, RATES.npsMax);
    const nps = Math.round(npsBase * RATES.nps);

    // 건강보험
    const health = Math.round(salary * RATES.health);

    // 장기요양보험 (건강보험료 기준)
    const ltc = Math.round(health * RATES.ltcRate);

    // 고용보험
    const empIns = Math.round(salary * RATES.empIns);

    // 근로자 합계
    const totalEmp = nps + health + ltc + empIns;
    // 사업주 합계 (산재 제외)
    const totalBiz = nps + health + ltc + empIns;

    // 표 업데이트 - 근로자
    document.getElementById('ins-nps-emp').textContent = formatKRW(nps);
    document.getElementById('ins-health-emp').textContent = formatKRW(health);
    document.getElementById('ins-ltc-emp').textContent = formatKRW(ltc);
    document.getElementById('ins-emp-ins-emp').textContent = formatKRW(empIns);
    document.getElementById('ins-total-emp').textContent = formatKRW(totalEmp);

    // 표 업데이트 - 사업주
    document.getElementById('ins-nps-biz').textContent = formatKRW(nps);
    document.getElementById('ins-health-biz').textContent = formatKRW(health);
    document.getElementById('ins-ltc-biz').textContent = formatKRW(ltc);
    document.getElementById('ins-emp-ins-biz').textContent = formatKRW(empIns);
    document.getElementById('ins-total-biz').textContent = formatKRW(totalBiz);

    // 실수령액 & 인건비
    document.getElementById('ins-net-salary').textContent = formatKRW(salary - totalEmp);
    document.getElementById('ins-total-cost').textContent = formatKRW(salary + totalBiz);

    document.getElementById('ins-result').style.display = 'block';
  });
})();
