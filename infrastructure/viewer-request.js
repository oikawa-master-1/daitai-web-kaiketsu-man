function handler(event) {
  var request = event.request;
  var uri = request.uri;
  var lastSegment = uri.slice(uri.lastIndexOf('/') + 1);

  if (uri.endsWith('/')) {
    request.uri = uri + 'index.html';
  } else if (!lastSegment.includes('.')) {
    request.uri = uri + '/index.html';
  }

  return request;
}
