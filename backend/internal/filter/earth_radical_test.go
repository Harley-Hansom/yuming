package filter

import (
	"github.com/babyname/fate/v4/ent"
	"testing"
)

func TestEarthRadicalRules(t *testing.T) {
	tests := []struct {
		name          string
		rules         EarthRadicalRules
		first, second string
		want          bool
	}{
		{"legacy unrestricted", EarthRadicalRules{}, "木", "宀", true},
		{"at least one first", EarthRadicalRules{AtLeastOne: true}, "土", "木", true},
		{"at least one second", EarthRadicalRules{AtLeastOne: true}, "木", "土", true},
		{"wuxing earth is not a radical", EarthRadicalRules{AtLeastOne: true}, "宀", "宀", false},
		{"first required", EarthRadicalRules{First: "required", Second: "excluded"}, "土", "木", true},
		{"position must not swap", EarthRadicalRules{First: "required", Second: "excluded"}, "木", "土", false},
		{"second required", EarthRadicalRules{First: "excluded", Second: "required"}, "木", "土", true},
		{"both required", EarthRadicalRules{First: "required", Second: "required"}, "土", "土", true},
		{"both excluded", EarthRadicalRules{First: "excluded", Second: "excluded"}, "木", "宀", true},
		{"excluded must reject", EarthRadicalRules{First: "excluded"}, "土", "木", false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if err := tt.rules.Validate(); err != nil {
				t.Fatal(err)
			}
			if got := tt.rules.Matches(tt.first, tt.second); got != tt.want {
				t.Fatalf("radicals=(%s,%s), got %v, want %v", tt.first, tt.second, got, tt.want)
			}
		})
	}
}

func TestEarthRadicalRulesRejectConflicts(t *testing.T) {
	for _, rules := range []EarthRadicalRules{
		{First: "invalid"},
		{Second: "invalid"},
		{AtLeastOne: true, First: "excluded", Second: "excluded"},
	} {
		if err := rules.Validate(); err == nil {
			t.Fatalf("expected validation error for %+v", rules)
		}
	}
}

func TestEarthRadicalRulesStayHardDuringFallback(t *testing.T) {
	flt := NewFilter(FilterOption{EarthRadical: EarthRadicalRules{AtLeastOne: true, First: "required", Second: "excluded"}})
	for _, tier := range []string{"strict", "moderate", "relaxed"} {
		flt.SetFilterStrictness(tier)
		if !flt.CheckNameRadicals(&ent.Character{Radical: "土"}, &ent.Character{Radical: "木"}) {
			t.Fatalf("valid name rejected at %s", tier)
		}
		if flt.CheckNameRadicals(&ent.Character{Radical: "木"}, &ent.Character{Radical: "土"}) {
			t.Fatalf("position constraint was relaxed at %s", tier)
		}
	}
}
