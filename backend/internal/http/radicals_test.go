package http

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestRadicalCatalogHasRealCharacterMappings(t *testing.T) {
	h := NewHandler(nil, nil, nil)
	r := httptest.NewRecorder()
	h.ServeHTTP(r, httptest.NewRequest(http.MethodGet, "/api/v1/radicals", nil))
	var catalog struct {
		Radicals []struct{ Radical, Characters string }
	}
	if err := json.Unmarshal(r.Body.Bytes(), &catalog); err != nil {
		t.Fatalf("catalog is not JSON: %v", err)
	}
	for _, group := range catalog.Radicals {
		if group.Radical == "木" && strings.Contains(group.Characters, "林") {
			return
		}
	}
	t.Fatal("wood radical mapping missing")
}

func TestGenerateRejectsConflictingNameRequirementsBeforeEngine(t *testing.T) {
	for _, fields := range []string{
		`"require_chars":"安","avoid_chars":"安"`,
		`"require_chars":"安","radical_rules":{"radical":"木","first":"required","second":"required"}`,
		`"radical_rules":{"radical":"不存在"}`,
		`"radical_rules":{},"earth_radical":{}`,
	} {
		r := httptest.NewRecorder()
		h := NewHandler(nil, nil, nil)
		body := `{"surname":"张","born":"2024/06/15 10:30",` + fields + `}`
		h.ServeHTTP(r, httptest.NewRequest(http.MethodPost, "/api/v1/generate", strings.NewReader(body)))
		if r.Code != 400 {
			t.Fatalf("want 400 before engine, got %d %s", r.Code, r.Body.String())
		}
	}
}
