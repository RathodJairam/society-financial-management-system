"""Forecasting models for monthly society expenses.

Implements:
- HistoricalAverage
- MovingAverage3M
- SeasonalNaive (when >= 12 months exist)
- LinearRegression (trend + optional cyclic month-of-year features when 24+ months exist)
- RidgeRegression (regularized trend + optional cyclic month-of-year features)
- RandomForestRegressor & GradientBoostingRegressor (when >= 12 continuous months exist)
"""

from __future__ import annotations

import math
from typing import Protocol

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import LinearRegression, Ridge

MODEL_VERSION = "v2.0"


class Forecaster(Protocol):
    name: str
    is_baseline: bool

    def fit_predict(self, train_df: pd.DataFrame, future_periods: list[tuple[int, int]]) -> list[float]:
        ...


def _build_features(indices: list[int], months: list[int], *, use_seasonality: bool) -> np.ndarray:
    cols = [np.array(indices, dtype=float)]
    if use_seasonality:
        m_arr = np.array(months, dtype=float)
        cols.append(np.sin(2.0 * math.pi * m_arr / 12.0))
        cols.append(np.cos(2.0 * math.pi * m_arr / 12.0))
    return np.column_stack(cols)


class HistoricalAverageForecaster:
    name = "HistoricalAverage"
    is_baseline = True

    def fit_predict(self, train_df: pd.DataFrame, future_periods: list[tuple[int, int]]) -> list[float]:
        obs = train_df.loc[~train_df["is_missing"], "amount_paid"].to_numpy(dtype=float)
        mean_val = float(np.mean(obs)) if len(obs) > 0 else 0.0
        mean_val = max(0.0, round(mean_val, 2))
        return [mean_val for _ in future_periods]


class MovingAverageForecaster:
    is_baseline = True

    def __init__(self, window: int = 3) -> None:
        self.window = window
        self.name = f"MovingAverage{window}M"

    def fit_predict(self, train_df: pd.DataFrame, future_periods: list[tuple[int, int]]) -> list[float]:
        obs = train_df.loc[~train_df["is_missing"], "amount_paid"].to_numpy(dtype=float)
        if len(obs) == 0:
            return [0.0 for _ in future_periods]
        recent = obs[-self.window :]
        avg = max(0.0, round(float(np.mean(recent)), 2))
        return [avg for _ in future_periods]


class SeasonalNaiveForecaster:
    name = "SeasonalNaive"
    is_baseline = True

    def fit_predict(self, train_df: pd.DataFrame, future_periods: list[tuple[int, int]]) -> list[float]:
        valid = train_df.loc[~train_df["is_missing"]]
        if valid.empty:
            return [0.0 for _ in future_periods]
        fallback = max(0.0, round(float(valid["amount_paid"].mean()), 2))
        by_month = valid.groupby(valid["expense_month"].astype(int))["amount_paid"].last().to_dict()
        preds: list[float] = []
        for _, m in future_periods:
            val = by_month.get(int(m), fallback)
            preds.append(max(0.0, round(float(val), 2)))
        return preds


class RegressionForecaster:
    is_baseline = False

    def __init__(self, *, use_ridge: bool, use_seasonality: bool, alpha: float = 1.0) -> None:
        self.use_ridge = use_ridge
        self.use_seasonality = use_seasonality
        self.alpha = alpha
        base = "RidgeRegression" if use_ridge else "LinearRegression"
        self.name = f"{base}Seasonal" if use_seasonality else base

    def fit_predict(self, train_df: pd.DataFrame, future_periods: list[tuple[int, int]]) -> list[float]:
        valid = train_df.loc[~train_df["is_missing"]].copy()
        if len(valid) < 2:
            return HistoricalAverageForecaster().fit_predict(train_df, future_periods)

        valid_idx = valid.index.to_list()
        valid_months = valid["expense_month"].astype(int).to_list()
        y_train = valid["amount_paid"].to_numpy(dtype=float)

        X_train = _build_features(valid_idx, valid_months, use_seasonality=self.use_seasonality)
        model = Ridge(alpha=self.alpha) if self.use_ridge else LinearRegression()
        model.fit(X_train, y_train)

        last_idx = int(train_df.index[-1])
        future_indices = [last_idx + i + 1 for i in range(len(future_periods))]
        future_months = [m for _, m in future_periods]
        X_future = _build_features(future_indices, future_months, use_seasonality=self.use_seasonality)

        preds = model.predict(X_future)
        return [max(0.0, round(float(p), 2)) for p in preds]


class TreeEnsembleForecaster:
    is_baseline = False

    def __init__(self, *, kind: str, use_seasonality: bool) -> None:
        self.kind = kind
        self.use_seasonality = use_seasonality
        self.name = "RandomForest" if kind == "rf" else "GradientBoosting"

    def fit_predict(self, train_df: pd.DataFrame, future_periods: list[tuple[int, int]]) -> list[float]:
        valid = train_df.loc[~train_df["is_missing"]].copy()
        if len(valid) < 4:
            return HistoricalAverageForecaster().fit_predict(train_df, future_periods)

        valid_idx = valid.index.to_list()
        valid_months = valid["expense_month"].astype(int).to_list()
        y_train = valid["amount_paid"].to_numpy(dtype=float)

        X_train = _build_features(valid_idx, valid_months, use_seasonality=self.use_seasonality)
        if self.kind == "rf":
            model = RandomForestRegressor(n_estimators=20, max_depth=3, random_state=42)
        else:
            model = GradientBoostingRegressor(
                n_estimators=20, max_depth=2, learning_rate=0.08, random_state=42
            )
        model.fit(X_train, y_train)

        last_idx = int(train_df.index[-1])
        future_indices = [last_idx + i + 1 for i in range(len(future_periods))]
        future_months = [m for _, m in future_periods]
        X_future = _build_features(future_indices, future_months, use_seasonality=self.use_seasonality)

        preds = model.predict(X_future)
        return [max(0.0, round(float(p), 2)) for p in preds]


def get_candidate_models(continuous_months: int) -> list[Forecaster]:
    """Selects candidate models appropriate for the available continuous history."""
    candidates: list[Forecaster] = [HistoricalAverageForecaster()]
    if continuous_months >= 6:
        candidates.append(MovingAverageForecaster(window=3))
    if continuous_months >= 12:
        candidates.append(SeasonalNaiveForecaster())
        candidates.append(RegressionForecaster(use_ridge=False, use_seasonality=False))
        candidates.append(RegressionForecaster(use_ridge=True, use_seasonality=False, alpha=1.0))
        candidates.append(TreeEnsembleForecaster(kind="rf", use_seasonality=True))
        candidates.append(TreeEnsembleForecaster(kind="gbr", use_seasonality=True))
    if continuous_months >= 24:
        candidates.append(RegressionForecaster(use_ridge=False, use_seasonality=True))
        candidates.append(RegressionForecaster(use_ridge=True, use_seasonality=True, alpha=1.0))
    return candidates
