package http

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

func TestGenerateRejectsInvalidEarthRulesBeforeCallingEngine(t *testing.T) {
	for _, rules := range []string{
		`{"at_least_one":true,"first":"excluded","second":"excluded"}`,
		`{"first":"unknown"}`,
		`{"second":"unknown"}`,
	} {
		h := NewHandler(nil, nil, nil)
		body := `{"surname":"张","born":"2024/06/15 10:30","earth_radical":` + rules + `}`
		recorder := httptest.NewRecorder()
		h.ServeHTTP(recorder, httptest.NewRequest(http.MethodPost, "/api/v1/generate", strings.NewReader(body)))
		if recorder.Code != http.StatusBadRequest || !strings.Contains(recorder.Body.String(), "土字旁") {
			t.Fatalf("want 400 with a clear conflict error, got %d %s", recorder.Code, recorder.Body.String())
		}
	}
}

func TestStaticJavaScriptModuleHasExecutableMimeType(t *testing.T) {
	h := NewHandler(nil, fstest.MapFS{"app.mjs": &fstest.MapFile{Data: []byte("export const ready = true;")}}, nil)
	recorder := httptest.NewRecorder()
	h.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/app.mjs", nil))
	if recorder.Code != http.StatusOK || !strings.Contains(recorder.Header().Get("Content-Type"), "javascript") {
		t.Fatalf("module must be served as JavaScript, got %d %s", recorder.Code, recorder.Header().Get("Content-Type"))
	}
}
