package filter

import (
	"testing"

	"github.com/babyname/fate/v4/ent"
)

func TestSelectedRadicalRules(t *testing.T) {
	for _, test := range []struct {
		target, first, second string
		want                  bool
	}{
		{"木", "木", "水", true},
		{"木", "水", "木", false},
		{"氵", "水", "木", true},
		{"艹", "艸", "木", true},
		{"金", "钅", "木", true},
	} {
		rules := RadicalRules{Radical: test.target, AtLeastOne: true, First: "required", Second: "excluded"}
		if err := rules.Validate(); err != nil {
			t.Fatal(err)
		}
		if got := rules.Matches(test.first, test.second); got != test.want {
			t.Fatalf("%+v: got %v", test, got)
		}
	}
	if err := (RadicalRules{Radical: "不存在"}).Validate(); err == nil {
		t.Fatal("unknown radical accepted")
	}
}

func TestRequiredCharactersAreNameLevelHardRules(t *testing.T) {
	flt := NewFilter(FilterOption{RequireCharacters: []string{"安"},
		EarthRadical: RadicalRules{Radical: "木", AtLeastOne: true}})
	for _, tier := range []string{"strict", "moderate", "relaxed"} {
		flt.SetFilterStrictness(tier)
		if !flt.CheckNameRadicals(&ent.Character{Char: "安", Radical: "宀"}, &ent.Character{Char: "林", Radical: "木"}) {
			t.Fatalf("valid combined requirement rejected at %s", tier)
		}
		if flt.CheckNameRadicals(&ent.Character{Char: "清", Radical: "水"}, &ent.Character{Char: "林", Radical: "木"}) {
			t.Fatalf("required character silently dropped at %s", tier)
		}
	}
}

func TestNameConstraintConflicts(t *testing.T) {
	for _, test := range []struct {
		rules             RadicalRules
		required, avoided []string
		wantError         bool
	}{
		{RadicalRules{}, []string{"安"}, nil, false},
		{RadicalRules{Radical: "木", AtLeastOne: true}, []string{"安"}, nil, false},
		{RadicalRules{Radical: "木", First: "required", Second: "required"}, []string{"安"}, nil, true},
		{RadicalRules{Radical: "木", First: "required", Second: "excluded"}, []string{"安", "林"}, nil, false},
		{RadicalRules{}, []string{"安"}, []string{"安"}, true},
		{RadicalRules{}, []string{"安", "林", "清"}, nil, true},
	} {
		err := test.rules.ValidateCharacters(test.required, test.avoided)
		if (err != nil) != test.wantError {
			t.Fatalf("%+v: %v", test, err)
		}
	}
}
