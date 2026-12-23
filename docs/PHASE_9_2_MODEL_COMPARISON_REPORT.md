# Phase 9.2 – ML Model Comparison Report

## 1. Chronological Validation Methodology
- **Method:** Expanding-window (rolling-origin) 1-step-ahead validation (`evaluation.py`).
- **Leakage Prevention:** Every test window fits strictly on `timeline.iloc[:pos]` and evaluates on `timeline.iloc[pos]`. Missing months are excluded rather than zero-filled.
- **Selection Rule:** Lowest expanding-window `MAE` across evaluated windows.

## 2. Measured Results on `ai-service/data/demo_expenses.csv` (30 Evaluation Windows: `2023-10` to `2026-03`)

| Model | Type | MAE (₹) | RMSE (₹) | MAPE (%) | sMAPE (%) | WAPE (%) | Selected |
|---|---|---:|---:|---:|---:|---:|---|
| `HistoricalAverage` | Baseline | **7,063.01** | 10,829.72 | 7.20 | 7.65 | 7.87 | **Yes** |
| `RidgeRegression` | ML Model | 7,975.42 | 10,764.16 | 8.59 | 8.63 | 8.88 | No |
| `LinearRegression` | ML Model | 8,003.31 | 10,789.44 | 8.62 | 8.66 | 8.91 | No |
| `SeasonalNaive` | Baseline | 8,390.06 | 10,761.78 | 8.96 | 9.32 | 9.34 | No |
| `RidgeRegressionSeasonal` | ML Model | 8,546.09 | 11,487.68 | 9.22 | 9.25 | 9.52 | No |
| `MovingAverage3M` | Baseline | 8,708.80 | 12,056.22 | 9.22 | 9.37 | 9.70 | No |
| `RandomForest` | ML Model | 9,385.50 | 12,659.82 | 10.08 | 10.03 | 10.45 | No |
| `GradientBoosting` | ML Model | 9,747.73 | 13,206.16 | 10.41 | 10.43 | 10.85 | No |
| `LinearRegressionSeasonal` | ML Model | 10,255.98 | 14,951.44 | 11.31 | 10.92 | 11.42 | No |

- **Note on Live Production Data:** Live `society_financial_db` currently has `6` recorded expenses across `57` calendar months, so live `/api/predictions/generate` returns `INSUFFICIENT` (`persisted: false`) rather than fabricating forecasts.
