import csv
import numpy as np
import joblib
from pathlib import Path
import json
from datetime import datetime
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split, GridSearchCV
from sklearn.metrics import accuracy_score, classification_report, f1_score, precision_score, recall_score, confusion_matrix

# ── Configuración ────────────────────────────────────────────────────────────
DATASET_PATH   = "data/DatasetTransformado_HFMA_Cacao.csv"
MODELS_DIR     = Path("models")
DATA_MODEL_PATH = Path("data/hfma_model.joblib")  # current for backward compat
RANDOM_STATE   = 42
N_SPLITS_KFOLD = 5
CLASS_LABELS   = {0: "Baja", 1: "Media", 2: "Alta"}

# Feature names for importance (must match FEATURE_ORDER)
FEATURE_NAMES = [
    "edad_cacao_aniosLOG", "variedad_cacao", "sombra", "epoca_muestreo",
    "textura_suelo", "pHLOG", "materia_organica_pctLOG", "fosforo_ppmLOG",
    "nitrogeno_pct", "potasio_cmol_kg", "humedad_suelo_pctLOG",
    "temperatura_media_CLOG", "precipitacion_mes_mmLOG", "fertilizacion_fosfatada",
    "uso_agroquimicos", "cobertura_vegetal", "esporas_HFMA_100g_sueloLOG",
    "colonizacion_radicular_pctLOG", "riqueza_morfotiposLOG", "indice_shannon",
]

# Variables que llegan crudas del sistema externo y deben transformarse con log10
LOG_FIELDS = {
    "edad_cacao_anios":          "edad_cacao_aniosLOG",
    "pH":                        "pHLOG",
    "materia_organica_pct":      "materia_organica_pctLOG",
    "fosforo_ppm":               "fosforo_ppmLOG",
    "humedad_suelo_pct":         "humedad_suelo_pctLOG",
    "temperatura_media_C":       "temperatura_media_CLOG",
    "precipitacion_mes_mm":      "precipitacion_mes_mmLOG",
    "esporas_HFMA_100g_suelo":   "esporas_HFMA_100g_sueloLOG",
    "colonizacion_radicular_pct":"colonizacion_radicular_pctLOG",
    "riqueza_morfotipos":        "riqueza_morfotiposLOG",
}

# Variables que pasan directo sin transformación
PASS_FIELDS = [
    "variedad_cacao", "sombra", "epoca_muestreo", "textura_suelo",
    "nitrogeno_pct", "potasio_cmol_kg", "fertilizacion_fosfatada",
    "uso_agroquimicos", "cobertura_vegetal", "indice_shannon",
]

# Orden exacto que espera el modelo (columnas 4-23 del dataset)
FEATURE_ORDER = [
    "edad_cacao_aniosLOG", "variedad_cacao", "sombra", "epoca_muestreo",
    "textura_suelo", "pHLOG", "materia_organica_pctLOG", "fosforo_ppmLOG",
    "nitrogeno_pct", "potasio_cmol_kg", "humedad_suelo_pctLOG",
    "temperatura_media_CLOG", "precipitacion_mes_mmLOG", "fertilizacion_fosfatada",
    "uso_agroquimicos", "cobertura_vegetal", "esporas_HFMA_100g_sueloLOG",
    "colonizacion_radicular_pctLOG", "riqueza_morfotiposLOG", "indice_shannon",
]


# ── Validación cruzada ───────────────────────────────────────────────────────
def kfold_validation(model, X, y, n_splits=N_SPLITS_KFOLD):
    skf = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=RANDOM_STATE)
    # Return multiple metrics for better assessment
    acc_scores = cross_val_score(model, X, y, cv=skf, scoring="accuracy")
    f1_scores = cross_val_score(model, X, y, cv=skf, scoring="f1_macro")
    return {
        "accuracy_mean": acc_scores.mean(),
        "accuracy_std": acc_scores.std(),
        "f1_macro_mean": f1_scores.mean(),
        "f1_macro_std": f1_scores.std(),
        "accuracy_scores": acc_scores.tolist()
    }


def leer_dataset(dataset=None):
    if dataset is None:
        with open(DATASET_PATH, encoding="latin1", newline="") as archivo:
            return leer_dataset(archivo)

    lector = csv.reader(dataset, delimiter=";")
    next(lector, None)
    muestras = []
    clases = []
    for fila in lector:
        if not any(celda.strip() for celda in fila):
            continue
        try:
            variables = [float(celda.replace(",", ".")) for celda in fila[4:24]]
            clase = float(fila[24].replace(",", "."))
        except (IndexError, ValueError) as error:
            raise ValueError(f"Valores inválidos en la fila {lector.line_num} del dataset") from error
        if clase not in CLASS_LABELS:
            raise ValueError(f"Clase inválida en la fila {lector.line_num} del dataset")
        muestras.append(variables)
        clases.append(int(clase))

    if not muestras:
        raise ValueError("El dataset no contiene muestras")
    return np.asarray(muestras), np.asarray(clases)


# ── Entrenamiento ────────────────────────────────────────────────────────────
def entrenar(version: str = None, use_balanced: bool = True, *,
             dataset=None, persist: bool = True, n_jobs: int = -1) -> tuple:
    """
    Entrena el modelo con mejoras para imbalance y reproducibilidad.
    Guarda versión + metadata con feature importances.
    """
    X, y = leer_dataset(dataset)

    print(f"Dataset: {X.shape[0]} muestras, {X.shape[1]} features")
    print(f"Distribución clases: {dict(zip(*np.unique(y, return_counts=True)))}\n")

    # K-Fold con class_weight (mejorado)
    base_model = RandomForestClassifier(
        random_state=RANDOM_STATE,
        class_weight='balanced' if use_balanced else None
    )
    cv_results = kfold_validation(base_model, X, y)
    print(f"CV Accuracy: {cv_results['accuracy_mean']:.4f} ± {cv_results['accuracy_std']:.4f}")
    print(f"CV F1-macro: {cv_results['f1_macro_mean']:.4f} ± {cv_results['f1_macro_std']:.4f}\n")

    # Hyperparameter tuning with GridSearchCV for better model (improvement)
    param_grid = {
        'n_estimators': [100, 150],
        'max_depth': [None, 10, 15],
        'min_samples_split': [2, 5],
        'min_samples_leaf': [1, 2]
    }
    grid_search = GridSearchCV(
        estimator=base_model,
        param_grid=param_grid,
        cv=StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE),
        scoring='f1_macro',
        n_jobs=n_jobs,
        verbose=0
    )
    grid_search.fit(X, y)
    best_params = grid_search.best_params_
    print(f"Best params from GridSearch: {best_params}")
    print(f"Best CV F1-macro: {grid_search.best_score_:.4f}\n")

    # Final training with best params on full data for production model, but use holdout for reporting
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=RANDOM_STATE, stratify=y
    )
    modelo = RandomForestClassifier(
        **best_params,
        random_state=RANDOM_STATE,
        class_weight='balanced' if use_balanced else None
    )
    modelo.fit(X_train, y_train)

    y_pred = modelo.predict(X_test)
    test_acc = accuracy_score(y_test, y_pred)
    test_f1 = f1_score(y_test, y_pred, average='macro')
    print(f"Holdout Accuracy: {test_acc:.4f}")
    print(f"Holdout F1-macro: {test_f1:.4f}")
    print(classification_report(y_test, y_pred, target_names=["Baja", "Media", "Alta"]))

    # Feature importances
    importances = dict(zip(FEATURE_NAMES, modelo.feature_importances_))
    sorted_importances = dict(sorted(importances.items(), key=lambda x: x[1], reverse=True))

    # Versioning
    if version is None:
        version = f"v{datetime.now().strftime('%Y%m%d-%H%M')}"

    # Enhanced metadata with more test metrics for reliability assessment
    y_pred_full = modelo.predict(X)
    metadata = {
        "version": version,
        "trained_at": datetime.now().isoformat(),
        "dataset_samples": int(X.shape[0]),
        "cv_accuracy_mean": round(cv_results['accuracy_mean'], 4),
        "cv_accuracy_std": round(cv_results['accuracy_std'], 4),
        "cv_f1_macro_mean": round(cv_results['f1_macro_mean'], 4),
        "cv_f1_macro_std": round(cv_results['f1_macro_std'], 4),
        "holdout_accuracy": round(test_acc, 4),
        "holdout_f1_macro": round(test_f1, 4),
        "best_params": best_params,
        "class_distribution": {int(k): int(v) for k, v in dict(zip(*np.unique(y, return_counts=True))).items()},
        "feature_importances": {k: round(v, 4) for k, v in sorted_importances.items()},
        "use_class_weight_balanced": use_balanced,
        "n_estimators": best_params.get('n_estimators', 100),
        "random_state": RANDOM_STATE,
        "full_data_accuracy": round(accuracy_score(y, y_pred_full), 4),
        "full_data_f1_macro": round(f1_score(y, y_pred_full, average='macro'), 4),
    }

    if persist:
        model_dir = MODELS_DIR / version
        model_dir.mkdir(parents=True, exist_ok=True)
        model_path = model_dir / "hfma_model.joblib"
        metadata_path = model_dir / "metadata.json"
        joblib.dump(modelo, model_path)
        with open(metadata_path, "w", encoding="utf-8") as f:
            json.dump(metadata, f, indent=2, ensure_ascii=False)

        joblib.dump(modelo, DATA_MODEL_PATH)
        print(f"Modelo guardado en versión: {version}")
        print(f"  - {model_path}")
        print(f"  - {metadata_path}")
        print(f"  - Current link actualizado: {DATA_MODEL_PATH}")

    return modelo, version, metadata


# Mapeo string → entero para variables categóricas (verificado contra el dataset real)
CATEGORICAL_MAPS = {
    "variedad_cacao": {
        "ICS-95": 0, "Criollo regional": 1, "TSH-565": 2, "Clon regional": 3, "CCN-51": 4
    },
    "sombra": {"Baja": 0, "Media": 1, "Alta": 2},
    "epoca_muestreo": {"Lluviosa": 0, "Seca": 1, "Transición": 2, "Transicián": 2, "Transicion": 2},
    "textura_suelo": {
        "Franco arcilloso": 0, "Franco": 1, "Arcilloso": 2, "Arenoso franco": 3, "Franco arenoso": 4
    },
    "fertilizacion_fosfatada": {"Baja": 0, "Media": 1, "Alta": 2},
    "uso_agroquimicos": {"Bajo": 0, "Medio": 1, "Alto": 2},
    "cobertura_vegetal": {
        "Sin cobertura": 0, "Cobertura parcial": 1, "Cobertura permanente": 2
    },
}

# ── Transformación de entrada ────────────────────────────────────────────────
def transformar_entrada(datos: dict) -> np.ndarray:
    """
    Recibe un dict con los campos crudos del sistema externo,
    aplica log10 donde corresponde y devuelve el vector listo para predecir.

    Campos esperados (escala original):
        edad_cacao_anios, variedad_cacao, sombra, epoca_muestreo,
        textura_suelo, pH, materia_organica_pct, fosforo_ppm,
        nitrogeno_pct, potasio_cmol_kg, humedad_suelo_pct,
        temperatura_media_C, precipitacion_mes_mm, fertilizacion_fosfatada,
        uso_agroquimicos, cobertura_vegetal, esporas_HFMA_100g_suelo,
        colonizacion_radicular_pct, riqueza_morfotipos, indice_shannon
    """
    features = {}

    for campo_crudo, campo_log in LOG_FIELDS.items():
        val = datos[campo_crudo]
        if val <= 0:
            val = 1e-6
        features[campo_log] = np.log10(val)

    for campo in PASS_FIELDS:
        val = datos[campo]
        if campo in CATEGORICAL_MAPS:
            # Si el valor es una cadena, se mapea. Si ya es numérico, se deja igual.
            if isinstance(val, str):
                val_mapped = CATEGORICAL_MAPS[campo].get(val)
                if val_mapped is None:
                    # En caso de variaciones de tildes o mayúsculas
                    val_clean = val.strip()
                    val_mapped = CATEGORICAL_MAPS[campo].get(val_clean, val)
                features[campo] = val_mapped
            else:
                features[campo] = val
        else:
            features[campo] = val

    return np.array([features[col] for col in FEATURE_ORDER], dtype=np.float64).reshape(1, -1)



# ── Predicción ───────────────────────────────────────────────────────────────
def predecir(datos: dict, model_version: str = None, *, modelo=None) -> dict:
    """
    Recibe los datos crudos del sistema externo y retorna la predicción.
    Soporta selección de versión del modelo para reproducibilidad.

    Parámetro
    ---------
    datos : dict con los 20 campos (ver transformar_entrada)
    model_version : opcional, ej "v20250115-1430"

    Retorna
    -------
    dict con:
        clase_predicha  → int (0, 1 o 2)
        etiqueta        → str ('Baja', 'Media' o 'Alta')
        probabilidades  → dict {0: p0, 1: p1, 2: p2}
        confianza       → float (probabilidad de la clase predicha)
        model_version   → str
    """
    import sys

    used_version = model_version or "v1.0-current"
    if modelo is None:
        model_path = MODELS_DIR / model_version / "hfma_model.joblib" if model_version else DATA_MODEL_PATH
        if not model_path.exists():
            print(f"Modelo {model_path} no encontrado, entrenando versión actual...", file=sys.stderr)
            _, trained_version, _ = entrenar()
            if model_version is None:
                model_path = MODELS_DIR / trained_version / "hfma_model.joblib"
            elif not model_path.exists():
                model_path = DATA_MODEL_PATH

        modelo = joblib.load(model_path)
        if not isinstance(modelo, RandomForestClassifier):
            print("Modelo inválido, reentrenando...", file=sys.stderr)
            modelo, trained_version, _ = entrenar()
            model_path = MODELS_DIR / trained_version / "hfma_model.joblib"
        if model_version is None and model_path.parent.name not in ("", "data"):
            used_version = model_path.parent.name

    vector = transformar_entrada(datos)

    clase        = int(modelo.predict(vector)[0])
    proba_arr    = modelo.predict_proba(vector)[0]
    probabilidades = {int(c): round(float(p), 4) for c, p in zip(modelo.classes_, proba_arr)}

    # ── Compute genera breakdown (heuristic logic moved here to be the single source of truth, avoiding duplication with frontend)
    glomosShare = 40.0
    acaulosporaShare = 35.0
    gigasporaShare = 18.0
    scutellosporaShare = 7.0

    ph = float(datos.get('pH', 6.0))
    if ph < 5.2:
        acaulosporaShare += 15.0
        glomosShare -= 12.0
    elif ph > 6.5:
        glomosShare += 15.0
        acaulosporaShare -= 12.0

    textura = str(datos.get('textura_suelo', '')).lower()
    if 'arenoso' in textura:
        gigasporaShare += 7.0
        scutellosporaShare += 3.0
        glomosShare -= 10.0

    agro = str(datos.get('uso_agroquimicos', '')).lower()
    if 'alto' in agro or 'medio' in agro:
        acaulosporaShare += 10.0
        glomosShare -= 10.0

    totalShare = glomosShare + acaulosporaShare + gigasporaShare + scutellosporaShare
    generaBreakdown = {
        "glomus": round((glomosShare / totalShare) * 100, 1),
        "acaulospora": round((acaulosporaShare / totalShare) * 100, 1),
        "gigaspora": round((gigasporaShare / totalShare) * 100, 1),
        "scutellospora": round((scutellosporaShare / totalShare) * 100, 1),
    }

    # Simple colonization estimate (for prompt and saving; in real use the RF drives the category)
    # (ported minimal from heuristic to avoid frontend logic)
    base_col = 40.0
    if 'franco' in textura and 'arcilloso' not in textura and 'arenoso' not in textura:
        base_col = 50.0
    elif 'arcilloso' in textura and 'franco' in textura:
        base_col = 45.0
    ph_factor = max(-15, min(10, (6.2 - abs(ph - 6.2)) * 5 ))
    p_factor = 5 if ph < 15 else (0 if ph < 25 else (-8 if ph < 40 else -18))
    mo = float(datos.get('materia_organica_pct', 3))
    mo_factor = min((mo - 2.5) * 3, 10)
    cov = str(datos.get('cobertura_vegetal', '')).lower()
    cov_factor = 8 if 'permanente' in cov else (4 if 'parcial' in cov else -5)
    colonizationLevel = max(8.0, min(95.0, base_col + ph_factor + p_factor + mo_factor + cov_factor ))

    return {
        "clase_predicha":  clase,
        "etiqueta":        CLASS_LABELS[clase],
        "probabilidades":  probabilidades,
        "confianza":       probabilidades[clase],
        "model_version":   used_version,
        "colonizationLevel": round(colonizationLevel, 1),
        "generaBreakdown": generaBreakdown,
    }


# ── Reliability Tests ────────────────────────────────────────────────────────
def run_reliability_tests(n_runs: int = 10, use_balanced: bool = True):
    """
    Run multiple training runs with different random seeds to assess model stability and reliability.
    This helps determine if the model is trustworthy (low variance across runs).
    """
    print("\n" + "="*60)
    print(f"RUNNING RELIABILITY TESTS ({n_runs} runs with different seeds)")
    print("="*60)

    X, y = leer_dataset()

    results = {
        'accuracy': [],
        'f1_macro': [],
        'cv_accuracy_mean': [],
        'feature_importance_top3': []
    }

    seeds = [42 + i*10 for i in range(n_runs)]  # Different seeds

    for i, seed in enumerate(seeds):
        print(f"\n--- Run {i+1}/{n_runs} (seed={seed}) ---")
        
        skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=seed)
        
        model = RandomForestClassifier(
            n_estimators=100,
            random_state=seed,
            class_weight='balanced' if use_balanced else None
        )
        
        cv_acc = cross_val_score(model, X, y, cv=skf, scoring='accuracy')
        cv_f1 = cross_val_score(model, X, y, cv=skf, scoring='f1_macro')
        
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=seed, stratify=y
        )
        model.fit(X_train, y_train)
        y_pred = model.predict(X_test)
        
        acc = accuracy_score(y_test, y_pred)
        f1 = f1_score(y_test, y_pred, average='macro')
        
        results['accuracy'].append(acc)
        results['f1_macro'].append(f1)
        results['cv_accuracy_mean'].append(cv_acc.mean())
        
        importances = dict(zip(FEATURE_NAMES, model.feature_importances_))
        top3 = sorted(importances.items(), key=lambda x: x[1], reverse=True)[:3]
        results['feature_importance_top3'].append([t[0] for t in top3])
        
        print(f"  Holdout Acc: {acc:.4f} | F1-macro: {f1:.4f}")
        print(f"  CV Acc mean: {cv_acc.mean():.4f} | CV F1 mean: {cv_f1.mean():.4f}")

    print("\n" + "-"*40)
    print("RELIABILITY SUMMARY")
    print("-"*40)
    print(f"Accuracy  - Mean: {np.mean(results['accuracy']):.4f} | Std: {np.std(results['accuracy']):.4f}")
    print(f"F1-macro  - Mean: {np.mean(results['f1_macro']):.4f} | Std: {np.std(results['f1_macro']):.4f}")
    print(f"CV Acc    - Mean: {np.mean(results['cv_accuracy_mean']):.4f} | Std: {np.std(results['cv_accuracy_mean']):.4f}")
    
    all_top = [item for sublist in results['feature_importance_top3'] for item in sublist]
    from collections import Counter
    top_counts = Counter(all_top)
    print(f"\nMost stable top features across runs:")
    for feat, count in top_counts.most_common(5):
        print(f"  {feat}: appeared in {count}/{n_runs} runs")

    print("\nInterpretation: Low std dev suggests the model is reasonably stable and reliable for this dataset size.")
    print("High variance would indicate the model may not be very trustworthy without more data or tuning.")

    return results


# ── Main / CLI ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import sys
    import json

    if len(sys.argv) > 1:
        if sys.argv[1] == "--test-reliability":
            n = int(sys.argv[2]) if len(sys.argv) > 2 else 10
            run_reliability_tests(n_runs=n)
            sys.exit(0)
        else:
            # CLI prediction
            try:
                input_data = sys.argv[1] if len(sys.argv) > 1 else sys.stdin.read()
                datos = json.loads(input_data)
                resultado = predecir(datos)
                print(json.dumps(resultado))
                sys.exit(0)
            except Exception as e:
                print(json.dumps({"error": str(e)}), file=sys.stderr)
                sys.exit(1)

    # Default behavior: train improved model + run reliability tests + demo prediction
    print("Training improved Random Forest model (balanced weights + GridSearch)...")
    modelo, version, meta = entrenar()

    print("\n" + "="*60)
    print("RUNNING RELIABILITY TESTS to verify if the model is trustworthy")
    print("="*60)
    run_reliability_tests(n_runs=10)

    # Demo
    print("\n" + "="*60)
    print("DEMO PREDICTION")
    datos_ejemplo = {
        "edad_cacao_anios": 9.2,
        "variedad_cacao": 1,
        "sombra": 0,
        "epoca_muestreo": 1,
        "textura_suelo": 2,
        "pH": 5.8,
        "materia_organica_pct": 3.5,
        "fosforo_ppm": 18.0,
        "nitrogeno_pct": 0.22,
        "potasio_cmol_kg": 0.45,
        "humedad_suelo_pct": 38.0,
        "temperatura_media_C": 27.5,
        "precipitacion_mes_mm": 180.0,
        "fertilizacion_fosfatada": 1,
        "uso_agroquimicos": 0,
        "cobertura_vegetal": 2,
        "esporas_HFMA_100g_suelo": 120.0,
        "colonizacion_radicular_pct": 45.0,
        "riqueza_morfotipos": 5.0,
        "indice_shannon": 1.38,
    }

    resultado = predecir(datos_ejemplo)
    print(json.dumps(resultado, indent=2))

