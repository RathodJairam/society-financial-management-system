import { config } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const VALID_HORIZONS = [1, 3, 6];
const VALID_CONFIDENCE = ['INSUFFICIENT', 'LOW', 'MEDIUM', 'HIGH'];

function validateForecastPoint(pt, index) {
  if (!pt || typeof pt !== 'object') {
    throw new ApiError(502, `Invalid AI response: forecast point #${index} is malformed`);
  }
  if (!Number.isInteger(pt.target_year) || !Number.isInteger(pt.target_month) || pt.target_month < 1 || pt.target_month > 12) {
    throw new ApiError(502, `Invalid AI response: forecast point #${index} has invalid target period`);
  }
  if (pt.predicted_amount !== null && (typeof pt.predicted_amount !== 'number' || Number.isNaN(pt.predicted_amount) || pt.predicted_amount < 0)) {
    throw new ApiError(502, `Invalid AI response: forecast point #${index} has invalid predicted_amount`);
  }
}

/**
 * Validates the FastAPI /predict response shape before returning or persisting.
 */
export function validateAiPredictResponse(payload, expectedHorizon) {
  if (!payload || typeof payload !== 'object' || payload.success !== true) {
    throw new ApiError(502, 'Invalid response received from AI prediction service');
  }
  if (payload.data_source !== 'ACTUAL') {
    throw new ApiError(502, 'AI service returned non-production data source; refusing to accept response');
  }
  if (!VALID_HORIZONS.includes(payload.horizon_months) || payload.horizon_months !== expectedHorizon) {
    throw new ApiError(502, 'AI service returned mismatched forecast horizon');
  }
  if (!VALID_CONFIDENCE.includes(payload.total_confidence_level)) {
    throw new ApiError(502, 'AI service returned invalid confidence level');
  }
  if (!Array.isArray(payload.monthly_totals) || !Array.isArray(payload.categories)) {
    throw new ApiError(502, 'AI service response is missing required forecast arrays');
  }

  payload.monthly_totals.forEach((pt, idx) => validateForecastPoint(pt, idx));
  for (const cat of payload.categories) {
    if (!cat || typeof cat !== 'object' || !Number.isInteger(cat.category_id) || typeof cat.category_name !== 'string') {
      throw new ApiError(502, 'AI service returned malformed category forecast');
    }
    if (!Array.isArray(cat.monthly_forecasts)) {
      throw new ApiError(502, 'AI service returned malformed category monthly_forecasts');
    }
    cat.monthly_forecasts.forEach((pt, idx) => validateForecastPoint(pt, idx));
  }

  return payload;
}

/**
 * Calls the internal FastAPI /predict endpoint using shared-secret auth and timeout protection.
 * Never logs or exposes the internal API key or service credentials.
 */
export async function callAiPredict({ records, horizonMonths, dataSource = 'ACTUAL' }, fetchImpl = fetch) {
  if (!config.aiInternalApiKey || config.aiInternalApiKey.trim() === '') {
    throw new ApiError(503, 'AI prediction service authentication is not configured');
  }

  const controller = new AbortController();
  const timeoutMs = config.aiRequestTimeoutMs || 10000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(`${config.aiServiceUrl}/predict`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-API-Key': config.aiInternalApiKey,
      },
      body: JSON.stringify({
        records,
        horizon_months: horizonMonths,
        data_source: dataSource,
      }),
      signal: controller.signal,
    });

    if (response.status === 401 || response.status === 403) {
      throw new ApiError(502, 'AI service rejected internal authentication');
    }
    if (!response.ok) {
      throw new ApiError(502, `AI prediction service returned HTTP ${response.status}`);
    }

    let body;
    try {
      body = await response.json();
    } catch {
      throw new ApiError(502, 'AI prediction service returned invalid JSON');
    }

    return validateAiPredictResponse(body, horizonMonths);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError') {
      throw new ApiError(504, 'AI prediction service request timed out');
    }
    throw new ApiError(503, 'AI prediction service is currently unavailable');
  } finally {
    clearTimeout(timer);
  }
}
