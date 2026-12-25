// Part of the Checkout screen (split out of CheckoutScreen.js, no change in behaviour).
// The small web page that opens Razorpay's payment window inside the app.
export function buildRazorpayHtml(razorpayData) {
  if (!razorpayData) return '';
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { background: #f8f9fa; font-family: sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; flex-direction: column; }
  .loader { text-align: center; padding: 20px; }
  .loader p { color: #666; font-size: 16px; margin-top: 10px; }
  .spinner { width: 40px; height: 40px; border: 4px solid #f3f3f3; border-top: 4px solid #1669ef; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto; }
  @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
</style>
</head>
<body>
<div class="loader">
  <div class="spinner"></div>
  <p>Opening payment...</p>
</div>
<script>
  function loadRazorpay() {
    var script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = function() {
      var options = {
        key: '${razorpayData.key_id}',
        amount: ${razorpayData.amount},
        currency: '${razorpayData.currency}',
        name: 'Univerin',
        description: '${razorpayData.description || ('Order from ' + razorpayData.shop_name)}',
        order_id: '${razorpayData.razorpay_order_id}',
        theme: { color: '#1669ef' },
        prefill: {
          contact: '${razorpayData.prefill_contact || ""}',
          name: '${razorpayData.prefill_name || ""}',
        },
        handler: function(response) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
          }));
        },
        modal: {
          ondismiss: function() {
            window.ReactNativeWebView.postMessage(JSON.stringify({ cancelled: true }));
          }
        }
      };
      var rzp = new Razorpay(options);
      rzp.on('payment.failed', function(response) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ failed: true, error: response.error.description }));
      });
      rzp.open();
    };
    script.onerror = function() {
      window.ReactNativeWebView.postMessage(JSON.stringify({ error: 'Failed to load Razorpay' }));
    };
    document.head.appendChild(script);
  }
  window.onload = loadRazorpay;
</script>
</body>
</html>`;
}
