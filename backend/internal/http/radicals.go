package http

import (
	"net/http"

	"github.com/babyname/fate/v4/resources"
)

// handleRadicals 只读返回同一 FATE 字库提取的部首目录，供两种模式共用。
func (h *Handler) handleRadicals(w http.ResponseWriter, r *http.Request) {
	catalog, err := resources.LoadRadicals()
	if err != nil {
		writeError(w, 500, "部首资料暂时不可用")
		return
	}
	writeJSON(w, 200, catalog)
}
