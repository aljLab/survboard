package main

import (
	"fmt"
	"net/http"
)

func main() {
	mux := http.NewServeMux()

	fs := http.FileServer(http.Dir("."))

	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" {
			http.ServeFile(w, r, "./index.html")
			return
		}

		fs.ServeHTTP(w, r)
	})

	fmt.Println("Listening on :4000")

	if err := http.ListenAndServe(":4000", mux); err != nil {
		fmt.Println("Failed to start server:", err)
	}
}