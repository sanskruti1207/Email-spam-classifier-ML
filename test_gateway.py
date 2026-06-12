import urllib.request
import json
import sys

URL = 'http://127.0.0.1:5000/predict'

def run_test(name, payload, expected_prediction, expect_override=False):
    print(f"--- Running Test: {name} ---")
    req = urllib.request.Request(
        URL,
        data=json.dumps(payload).encode(),
        headers={'Content-Type': 'application/json'}
    )
    try:
        with urllib.request.urlopen(req) as res:
            data = json.loads(res.read().decode())
            prediction = data.get('prediction')
            spam_prob = data.get('spam_probability')
            safe_prob = data.get('safe_probability')
            gateway = data.get('security_gateway', {})
            spoof_alert = gateway.get('spoof_alert', False)
            auth_warnings = gateway.get('auth_warnings', [])
            
            print(f"Verdict: {prediction}")
            print(f"Probabilities - Safe: {safe_prob}%, Spam: {spam_prob}%")
            print(f"Spoof Alert: {spoof_alert}, Warnings: {auth_warnings}")
            
            # Checks
            assert prediction == expected_prediction, f"Expected {expected_prediction}, got {prediction}"
            if expect_override:
                assert safe_prob <= 4.0, f"Expected safe probability to be forced <= 4%, got {safe_prob}%"
                assert spam_prob >= 96.0, f"Expected spam probability to be forced >= 96%, got {spam_prob}%"
                print("Override successfully applied!")
            else:
                print("Normal classification path applied.")
                
            print("PASS\n")
            return True
    except Exception as e:
        print(f"FAIL: {e}")
        if 'data' in locals() or 'data' in globals():
            print(f"Response: {data}")
        return False

def main():
    print("Starting Programmatic Security Gateway Validation Tests...")
    
    tests = [
        {
            "name": "Legitimate Email with Valid Authentication (Ham)",
            "payload": {
                "email": "Hi team, please find the updated project milestones for the Q3 release. Let me know your thoughts.",
                "sender": "manager@company.com",
                "spf": "PASS",
                "dkim": "PASS",
                "dmarc": "PASS"
            },
            "expected_prediction": "Not Spam",
            "expect_override": False
        },
        {
            "name": "Standard Spam Email with Valid Authentication",
            "payload": {
                "email": "CONGRATULATIONS! You have been selected to win a free gift card prize. Claim your sweepstakes coins now!",
                "sender": "rewards@luckywinners.net",
                "spf": "PASS",
                "dkim": "PASS",
                "dmarc": "PASS"
            },
            "expected_prediction": "Spam",
            "expect_override": False
        },
        {
            "name": "Legitimate Text with SPF Failure (Override to Spam)",
            "payload": {
                "email": "Hi team, please find the updated project milestones for the Q3 release. Let me know your thoughts.",
                "sender": "manager@company.com",
                "spf": "FAIL",
                "dkim": "PASS",
                "dmarc": "PASS"
            },
            "expected_prediction": "Spam",
            "expect_override": True
        },
        {
            "name": "Legitimate Text with DKIM Failure (Override to Spam)",
            "payload": {
                "email": "Hi team, please find the updated project milestones for the Q3 release. Let me know your thoughts.",
                "sender": "manager@company.com",
                "spf": "PASS",
                "dkim": "FAIL",
                "dmarc": "PASS"
            },
            "expected_prediction": "Spam",
            "expect_override": True
        },
        {
            "name": "Legitimate Text with DMARC Failure (Override to Spam)",
            "payload": {
                "email": "Hi team, please find the updated project milestones for the Q3 release. Let me know your thoughts.",
                "sender": "manager@company.com",
                "spf": "PASS",
                "dkim": "PASS",
                "dmarc": "FAIL"
            },
            "expected_prediction": "Spam",
            "expect_override": True
        },
        {
            "name": "Brand Spoofing Attempt (Paypal Impersonation from net domain)",
            "payload": {
                "email": "Your recent payment was declined. Please verify your billing details on PayPal.",
                "sender": "security@paypal-rewards.net",
                "spf": "PASS",
                "dkim": "PASS",
                "dmarc": "PASS"
            },
            "expected_prediction": "Spam",
            "expect_override": True
        }
    ]
    
    all_passed = True
    for test in tests:
        success = run_test(
            test["name"], 
            test["payload"], 
            test["expected_prediction"], 
            test["expect_override"]
        )
        if not success:
            all_passed = False
            
    if all_passed:
        print("All security gateway verification tests PASSED successfully!")
        sys.exit(0)
    else:
        print("Some tests FAILED.")
        sys.exit(1)

if __name__ == "__main__":
    main()
