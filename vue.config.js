module.exports = {
  parallel: false,
  devServer: {
    proxy: { '^/(api/|docs|openapi.json)': { target: 'http://127.0.0.1:3000' } }
  }
}
