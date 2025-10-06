// src/CorporationTaxCalculator.jsx
import React, { useState, useMemo, useEffect } from "react";

/*
  CorporationTaxCalculator.jsx
  - Uses your color palette via src/index.css
  - Calculates taxes live and has Check Discount & Check Payment buttons
  - Discount is based on totalTax brackets
  - Payment fine is based on days late
  - Order of calculations:
      totalTax (computed from base)
      discount (optional, based on totalTax)
      when checking payment: use discounted total if present, subtract advance, then apply fine
  - Buttons are disabled when required inputs are missing or invalid
*/

export default function CorporationTaxCalculator() {
  // inputs (strings so we control formatting and empty values)
  const [customerId, setCustomerId] = useState("");
  const [baseTariff, setBaseTariff] = useState("");
  const [advance, setAdvance] = useState("");
  const [lastDate, setLastDate] = useState("");
  const [paymentDate, setPaymentDate] = useState("");

  // results and errors
  const [discountResult, setDiscountResult] = useState(null);
  const [paymentResult, setPaymentResult] = useState(null);
  const [dateError, setDateError] = useState("");

  // safe numeric parsing
  const base = parseFloat(baseTariff) > 0 ? parseFloat(baseTariff) : 0;
  const adv = parseFloat(advance) > 0 ? parseFloat(advance) : 0;

  // Taxes rules
  const houseTax = useMemo(() => base * 0.10, [base]); // 10% of base
  const maintenanceTax = useMemo(() => base * 0.05, [base]); // 5% of base
  const drainageTax = useMemo(() => (base + houseTax) * 0.06, [base, houseTax]); // 6% of (base + house)
  const totalTax = useMemo(() => base + houseTax + drainageTax + maintenanceTax, [base, houseTax, drainageTax, maintenanceTax]);

  // currency formatter (Indian format with rupee symbol)
  const fmt = (n) => {
    try {
      return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(n || 0));
    } catch (e) {
      return `₹ ${Number(n || 0).toFixed(2)}`;
    }
  };

  // clear results when core inputs change to avoid stale outputs
  useEffect(() => {
    setDiscountResult(null);
    setPaymentResult(null);
    setDateError("");
  }, [baseTariff, advance, lastDate, paymentDate]);

  // Validate dates: lastDate must be strictly less than paymentDate
  function validateDates(pDate, lDate) {
    if (!pDate || !lDate) return "";
    const p = new Date(pDate);
    const l = new Date(lDate);
    if (isNaN(p) || isNaN(l)) return "Invalid date(s).";
    if (l >= p) return "Last date of payment should be less than Date of payment.";
    return "";
  }

  // Discount rules (chosen boundaries to be inclusive & non-overlapping)
  function handleCheckDiscount() {
    const t = totalTax;
    let pct = 0;
    if (t >= 100 && t <= 4000) pct = 5;
    else if (t > 4000 && t <= 5000) pct = 10;
    else if (t > 5000 && t <= 6000) pct = 12;
    else if (t > 6000 && t <= 7000) pct = 14;
    else pct = 0;

    const discountAmount = (t * pct) / 100;
    const totalAfterDiscount = Math.max(0, t - discountAmount);

    setDiscountResult({
      percentage: pct,
      discountAmount,
      totalAfterDiscount,
      computedFrom: t,
    });
    // clear any previous payment result - payment should be re-checked after discount
    setPaymentResult(null);
  }

  // Payment / fine rules
  function handleCheckPayment() {
    const err = validateDates(paymentDate, lastDate);
    setDateError(err);
    if (err) {
      setPaymentResult({ error: err });
      return;
    }

    const p = new Date(paymentDate);
    const l = new Date(lastDate);
    const msPerDay = 24 * 60 * 60 * 1000;
    // compute full days late (round down)
    const daysDiff = Math.floor((p - l) / msPerDay);

    // chosen interpretation (non-overlapping):
    // <= 30 days -> 10%; 31..60 -> 15%; >60 -> 25%
    let finePct = 0;
    if (daysDiff <= 30) finePct = 10;
    else if (daysDiff <= 60) finePct = 15;
    else finePct = 25;

    // Which base to apply fine to? If discount applied, use discounted total; else use totalTax
    const baseForFine = discountResult ? discountResult.totalAfterDiscount : totalTax;

    // Advance reduces outstanding amount before applying fine
    const outstandingBeforeFine = Math.max(0, baseForFine - adv);
    const fineAmount = (outstandingBeforeFine * finePct) / 100;
    const totalToPay = Math.max(0, outstandingBeforeFine + fineAmount);

    setPaymentResult({
      daysDiff,
      finePct,
      outstandingBeforeFine,
      fineAmount,
      totalToPay,
      usedDiscount: !!discountResult,
    });
  }

  // Helper to determine button enabled states
  const canCheckDiscount = totalTax >= 100; // discount only meaningful when tax >= 100 as per bracket
  const canCheckPayment = lastDate && paymentDate && validateDates(paymentDate, lastDate) === "";

  return (
    <div className="page-wrap">
      <div className="tax-container">
        <header className="header">
          <h1>Corporation Tax Bill Calculator</h1>
        </header>

        <div className="grid">
          {/* Left: Inputs */}
          <div className="panel">
            <div className="field">
              <label htmlFor="cid">Customer ID</label>
              <input id="cid" type="text" placeholder="e.g. CUST-001" value={customerId} onChange={(e) => setCustomerId(e.target.value)} />
            </div>

            <div className="field">
              <label htmlFor="base">Base Tariff (₹)</label>
              <input
                id="base"
                inputMode="decimal"
                type="number"
                min="0"
                step="0.01"
                placeholder="Enter base tariff"
                value={baseTariff}
                onChange={(e) => setBaseTariff(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="advance">Advance Amount (already paid, ₹)</label>
              <input
                id="advance"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={advance}
                onChange={(e) => setAdvance(e.target.value)}
              />
            </div>

            <div className="row-two">
              <div className="field">
                <label htmlFor="lastDate">Last date of payment (due)</label>
                <input id="lastDate" type="date" value={lastDate} onChange={(e) => setLastDate(e.target.value)} aria-invalid={!!dateError} />
              </div>

              <div className="field">
                <label htmlFor="paymentDate">Date of payment (actual)</label>
                <input id="paymentDate" type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} aria-invalid={!!dateError} />
              </div>
            </div>

            {dateError ? <div className="error" role="alert">{dateError}</div> : <div className="hint">Note: last date must be earlier than payment date.</div>}

            <div style={{ marginTop: 12 }} className="controls" role="group" aria-label="actions">
              <button
                className="btn"
                type="button"
                onClick={handleCheckDiscount}
                disabled={!canCheckDiscount}
                title={canCheckDiscount ? "Calculate discount for current total tax" : "Total tax must be at least ₹100 to qualify for discount"}
              >
                Check Discount
              </button>

              <button
                className="btn secondary"
                type="button"
                onClick={handleCheckPayment}
                disabled={!canCheckPayment}
                title={canCheckPayment ? "Calculate payment including fine" : "Enter valid dates (last < payment) to check payment"}
              >
                Check Payment
              </button>
            </div>
          </div>

          {/* Right: Results */}
          <div className="results">
            <div className="card" aria-live="polite">
              <h3 style={{ margin: 0, marginBottom: 8 }}>Breakdown (live)</h3>
              <div className="kv"><div className="label">Base Tariff</div><div className="value">{fmt(base)}</div></div>
              <div className="kv"><div className="label">House Tax (10% of base)</div><div className="value">{fmt(houseTax)}</div></div>
              <div className="kv"><div className="label">Drainage Tax (6% of base + house)</div><div className="value">{fmt(drainageTax)}</div></div>
              <div className="kv"><div className="label">Maintenance Tax (5% of base)</div><div className="value">{fmt(maintenanceTax)}</div></div>
              <div className="kv bold" style={{ marginTop: 8 }}><div className="label">Total Tax (sum)</div><div className="value">{fmt(totalTax)}</div></div>
              <div className="kv small"><div className="label">Advance entered</div><div className="value">{fmt(adv)}</div></div>
            </div>

            <div className="card" aria-live="polite">
              <h3 style={{ margin: 0, marginBottom: 8 }}>Discount Result</h3>
              {discountResult ? (
                <>
                  <div className="kv"><div className="label">Based on total tax</div><div className="value">{fmt(discountResult.computedFrom)}</div></div>
                  <div className="kv"><div className="label">Discount %</div><div className="value">{discountResult.percentage}%</div></div>
                  <div className="kv"><div className="label">Discount amount</div><div className="value">{fmt(discountResult.discountAmount)}</div></div>
                  <div className="kv bold"><div className="label">Total after discount</div><div className="value">{fmt(discountResult.totalAfterDiscount)}</div></div>
                </>
              ) : (
                <div className="hint">Click <strong>Check Discount</strong> to evaluate discount (applies when total tax ≥ ₹100).</div>
              )}
            </div>

            <div className="card" aria-live="polite">
              <h3 style={{ margin: 0, marginBottom: 8 }}>Payment Result</h3>

              {paymentResult ? (
                paymentResult.error ? (
                  <div className="error">{paymentResult.error}</div>
                ) : (
                  <>
                    <div className="kv"><div className="label">Days late (difference)</div><div className="value">{paymentResult.daysDiff} days</div></div>
                    <div className="kv"><div className="label">Fine %</div><div className="value">{paymentResult.finePct}%</div></div>
                    <div className="kv"><div className="label">Outstanding before fine (after advance)</div><div className="value">{fmt(paymentResult.outstandingBeforeFine)}</div></div>
                    <div className="kv"><div className="label">Fine amount</div><div className="value">{fmt(paymentResult.fineAmount)}</div></div>
                    <div className="kv bold"><div className="label">Total to pay</div><div className="value">{fmt(paymentResult.totalToPay)}</div></div>
                    <div style={{ marginTop: 8 }} className="kv small"><div className="label">Used discount?</div><div className="value">{paymentResult.usedDiscount ? "Yes" : "No"}</div></div>
                  </>
                )
              ) : (
                <div className="hint">Click <strong>Check Payment</strong> (after entering valid dates) to compute fines and final payable amount.</div>
              )}
            </div>

            <div className="notes">
              <strong>Notes:</strong>
              <ul>
                <li>House Tax = 10% of Base Tariff; Drainage = 6% of (Base + House); Maintenance = 5% of Base.</li>
                <li>Discount is computed from totalTax (before advance). Payment calculation uses discounted total if you applied discount, then reduces the advance, then computes the fine.</li>
                <li>Fine rules chosen: ≤30 days → 10%; 31–60 → 15%; &gt;60 → 25% (these ranges avoid overlap).</li>
                <li>All outputs are floored to ₹0.00 (no negative payable amounts shown if advance  amount).</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
