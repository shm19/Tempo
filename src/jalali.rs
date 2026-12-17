use chrono::{Datelike, NaiveDate};

const BREAKS: [i64; 20] = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324,
    2394, 2456, 3178,
];

fn modulo(a: i64, b: i64) -> i64 {
    a - a / b * b
}

struct Year {
    leap: i64,
    gy: i64,
    march: i64,
}

fn year(jy: i64) -> Year {
    let gy = jy + 621;
    let mut leap_j = -14;
    let mut previous = BREAKS[0];
    let mut jump = 0;
    for next in &BREAKS[1..] {
        jump = next - previous;
        if jy < *next {
            break;
        }
        leap_j += jump / 33 * 8 + modulo(jump, 33) / 4;
        previous = *next;
    }
    let mut n = jy - previous;
    leap_j += n / 33 * 8 + (modulo(n, 33) + 3) / 4;
    if modulo(jump, 33) == 4 && jump - n == 4 {
        leap_j += 1;
    }
    let leap_g = gy / 4 - (gy / 100 + 1) * 3 / 4 - 150;
    let march = 20 + leap_j - leap_g;
    if jump - n < 6 {
        n = n - jump + (jump + 4) / 33 * 33;
    }
    let mut leap = modulo(modulo(n + 1, 33) - 1, 4);
    if leap == -1 {
        leap = 4;
    }
    Year { leap, gy, march }
}

fn to_jdn(gy: i64, gm: i64, gd: i64) -> i64 {
    let d = (gy + (gm - 8) / 6 + 100100) * 1461 / 4 + (153 * modulo(gm + 9, 12) + 2) / 5 + gd
        - 34840408;
    d - (gy + 100100 + (gm - 8) / 6) / 100 * 3 / 4 + 752
}

fn from_jdn(jdn: i64) -> (i64, i64, i64) {
    let mut j = 4 * jdn + 139361631;
    j += (4 * jdn + 183187720) / 146097 * 3 / 4 * 4 - 3908;
    let i = modulo(j, 1461) / 4 * 5 + 308;
    let d = modulo(i, 153) / 5 + 1;
    let m = modulo(i / 153, 12) + 1;
    (j / 1461 - 100100 + (8 - m) / 6, m, d)
}

pub fn to_jalali(date: NaiveDate) -> (i64, i64, i64) {
    let jdn = to_jdn(date.year() as i64, date.month() as i64, date.day() as i64);
    let mut jy = from_jdn(jdn).0 - 621;
    let r = year(jy);
    let mut k = jdn - to_jdn(r.gy, 3, r.march);
    if k >= 0 {
        if k <= 185 {
            return (jy, 1 + k / 31, modulo(k, 31) + 1);
        }
        k -= 186;
    } else {
        jy -= 1;
        k += 179;
        if r.leap == 1 {
            k += 1;
        }
    }
    (jy, 7 + k / 30, modulo(k, 30) + 1)
}

pub fn to_gregorian(jy: i64, jm: i64, jd: i64) -> Option<NaiveDate> {
    let r = year(jy);
    let (y, m, d) = from_jdn(to_jdn(r.gy, 3, r.march) + (jm - 1) * 31 - jm / 7 * (jm - 7) + jd - 1);
    NaiveDate::from_ymd_opt(y as i32, m as u32, d as u32)
}

pub fn month_length(jy: i64, jm: i64) -> i64 {
    match jm {
        1..=6 => 31,
        7..=11 => 30,
        _ if year(jy).leap == 0 => 30,
        _ => 29,
    }
}

pub fn next_month(date: NaiveDate, anchor: i64) -> Option<NaiveDate> {
    let (y, m, _) = to_jalali(date);
    let (y, m) = if m == 12 { (y + 1, 1) } else { (y, m + 1) };
    to_gregorian(y, m, anchor.min(month_length(y, m)))
}
