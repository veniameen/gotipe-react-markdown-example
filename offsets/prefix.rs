fn main() {
    let prefix = "🚀";
    let counts = (
        prefix.chars().count(),
        prefix.len(),
        prefix.encode_utf16().count(),
    );
    assert_eq!(counts, (1, 4, 2));
    println!(
        "Rust prefix {prefix}: {} scalar, {} UTF-8 bytes, {} UTF-16 units",
        counts.0, counts.1, counts.2
    );
}
