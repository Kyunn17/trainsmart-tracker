<?php

namespace Database\Seeders;

use App\Models\Fact;
use App\Models\User;
use Illuminate\Database\Seeder;

class FactSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::where('role', 'admin')->first();
        if (!$admin) {
            return;
        }

        $now = now();

        $facts = [
            [
                'slug' => 'frekuensi-latihan-otot-2x-seminggu',
                'title' => 'Melatih Setiap Otot 2x Seminggu Cenderung Lebih Efektif untuk Hipertrofi',
                'summary' => 'Pada sebagian besar orang, membagi volume latihan menjadi 2 sesi per minggu per kelompok otot cenderung menghasilkan pertumbuhan otot lebih baik dibanding 1 kali seminggu.',
                'body' => "Banyak pemula memulai dengan pola latihan satu kelompok otot per hari dalam seminggu (seperti bro split). Meskipun tetap dapat membangun otot, bukti penelitian menunjukkan bahwa melatih setiap kelompok otot setidaknya dua kali seminggu cenderung memberikan stimulus sintesis protein otot yang lebih sering.\n\nManfaat utamanya juga bersifat praktis: membagi 10–14 set mingguan ke dalam 2 hari membuat kualitas tiap set tetap tinggi karena kelelahan lokal pada satu sesi tidak terlalu menumpuk.",
                'category' => 'training',
                'practical_takeaway' => 'Jika Anda berlatih 3–4 hari seminggu, pertimbangkan split Full Body atau Upper/Lower agar setiap otot utama terstimulasi 2x/minggu dengan volume yang merata.',
                'evidence_level' => 'strong',
                'sources' => [
                    [
                        // TODO: Verify exact citation details (authors, year, journal, DOI) against the actual paper before publishing.
                        'title' => 'Effects of Resistance Training Frequency on Measures of Muscle Hypertrophy: A Systematic Review and Meta-Analysis',
                        'authors' => 'Schoenfeld BJ, Ogborn D, Krieger JW',
                        'year' => 2016,
                        'journal' => 'Sports Medicine',
                        'doi_or_url' => null, // TODO: Verify DOI/URL before publishing
                    ],
                ],
            ],
            [
                'slug' => 'asupan-protein-harian-optimal-1-6-g-kg',
                'title' => 'Asupan Protein Sekitar 1,6 g/kg Berat Badan Cukup untuk Sebagian Besar Target Hipertrofi',
                'summary' => 'Meta-analisis menunjukkan bahwa tambahan massa otot dari latihan beban cenderung mencapai titik jenuh di kisaran 1,6 gram protein per kilogram berat badan per hari.',
                'body' => "Mitos di gym sering menyarankan konsumsi protein yang sangat tinggi (hingga 2,5–3 g/kg). Pada kenyataannya, sintesis jaringan otot memiliki batas biologis harian.\n\nBagi sebagian besar individu sehat yang rutin berlatih beban, asupan di kisaran 1,6 g/kg/hari (atau rentang 1,4–2,0 g/kg sebagai batas aman saat defisit kalori) sudah memaksimalkan adaptasi hipertrofi. Kelebihan protein di atas ambang tersebut umumnya tidak menambah pertumbuhan otot secara signifikan.",
                'category' => 'nutrition',
                'practical_takeaway' => 'Targetkan ~1,6 g protein per kg berat badan per hari yang dibagi ke dalam 3–4 kali makan (misalnya untuk berat 70 kg, sekitar 110–115 g protein/hari).',
                'evidence_level' => 'strong',
                'sources' => [
                    [
                        // TODO: Verify exact citation details (authors, year, journal, DOI) against the actual paper before publishing.
                        'title' => 'A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults',
                        'authors' => 'Morton RW, Murphy KT, McKellar SR, et al.',
                        'year' => 2018,
                        'journal' => 'British Journal of Sports Medicine',
                        'doi_or_url' => null, // TODO: Verify DOI/URL before publishing
                    ],
                ],
            ],
            [
                'slug' => 'hubungan-dosis-respons-volume-latihan-mingguan',
                'title' => 'Volume Latihan Mingguan Memengaruhi Hipertrofi dengan Efek Diminishing Returns',
                'summary' => 'Menambah jumlah set mingguan per kelompok otot cenderung meningkatkan pertumbuhan otot hingga kisaran 10+ set/minggu, namun penambahan ekstrem berisiko mengganggu pemulihan.',
                'body' => "Volume mingguan—yang diukur dari total set kerja efektif mendekati failure (RIR 0–3)—adalah salah satu pemicu utama hipertrofi.\n\nPenelitian menunjukkan adanya hubungan dosis-respons: berpindah dari <5 set menjadi 10+ set per otot per minggu umumnya memberi hasil lebih baik. Namun, menambah volume terus-menerus tidak menghasilkan kenaikan linear; di atas kapasitas pemulihan individu, kelelahan sistemik dan risiko cedera justru meningkat.",
                'category' => 'training',
                'practical_takeaway' => 'Mulailah dari 8–12 set kerja per kelompok otot per minggu dengan 1–2 RIR. Naikkan volume secara bertahap hanya jika pemulihan dan progres beban Anda tetap baik.',
                'evidence_level' => 'moderate',
                'sources' => [
                    [
                        // TODO: Verify exact citation details (authors, year, journal, DOI) against the actual paper before publishing.
                        'title' => 'Dose-response relationship between weekly resistance training volume and increases in muscle mass: A systematic review and meta-analysis',
                        'authors' => 'Schoenfeld BJ, Ogborn D, Krieger JW',
                        'year' => 2017,
                        'journal' => 'Journal of Sports Sciences',
                        'doi_or_url' => null, // TODO: Verify DOI/URL before publishing
                    ],
                ],
            ],
            [
                'slug' => 'peran-tidur-terhadap-pemulihan-dan-sintesis-otot',
                'title' => 'Kurang Tidur Dapat Menghambat Sintesis Protein Otot dan Pemulihan Latihan',
                'summary' => 'Durasi tidur yang terlalu singkat dalam beberapa hari berturut-turut dikaitkan dengan penurunan laju sintesis protein otot dan performa latihan.',
                'body' => "Latihan di gym hanya memberikan sinyal stimulus; adaptasi dan perbaikan jaringan justru terjadi saat tubuh beristirahat, terutama ketika tidur.\n\nStudi eksperimental menunjukkan bahwa pembatasan tidur dapat menurunkan laju sintesis protein miofibrilar dan meningkatkan rasa lelah subjektif. Bagi atlet maupun pemula, mengorbankan jam tidur demi sesi latihan ekstra sering kali kontraproduktif.",
                'category' => 'recovery',
                'practical_takeaway' => 'Usahakan tidur 7–9 jam per malam secara konsisten. Jika baru tidur <6 jam, pertimbangkan menurunkan intensitas atau volume sesi hari itu.',
                'evidence_level' => 'moderate',
                'sources' => [
                    [
                        // TODO: Verify exact citation details (authors, year, journal, DOI) against the actual paper before publishing.
                        'title' => 'The effect of sleep restriction, with or without high-intensity interval exercise, on myofibrillar protein synthesis in healthy young men',
                        'authors' => 'Saner NJ, Lee MJ, Pitchford NW, et al.',
                        'year' => 2020,
                        'journal' => 'The Journal of Physiology',
                        'doi_or_url' => null, // TODO: Verify DOI/URL before publishing
                    ],
                ],
            ],
            [
                'slug' => 'mitos-spot-reduction-membakar-lemak-area-tertentu',
                'title' => 'Mitos Spot Reduction: Latihan Perut Tidak Membakar Lemak Perut Secara Selektif',
                'summary' => 'Melatih satu area tubuh secara berulang dapat menguatkan dan membesarkan otot di area tersebut, tetapi tidak membakar jaringan lemak tepat di atasnya secara lokal.',
                'body' => "Salah satu mitos paling umum di gym adalah melakukan ratusan crunch untuk menghilangkan lemak perut, atau tricep kickback untuk mengecilkan lemak lengan.\n\nPengurangan lemak tubuh terjadi secara sistemik ketika tubuh berada dalam defisit energi (kalori masuk lebih kecil daripada kalori keluar), dan pola pengurangan lemak dipengaruhi oleh faktor genetik serta hormonal—bukan oleh otot mana yang paling banyak digerakkan.",
                'category' => 'myth',
                'practical_takeaway' => 'Gunakan latihan perut untuk memperkuat inti tubuh (core) dan stabilitas angkatan, sementara pengurangan lemak tubuh dicapai melalui defisit kalori moderat dan aktivitas fisik menyeluruh.',
                'evidence_level' => 'strong',
                'sources' => [
                    [
                        // TODO: Verify exact citation details (authors, year, journal, DOI) against the actual paper before publishing.
                        'title' => 'The effect of abdominal exercise on abdominal fat',
                        'authors' => 'Vispute SS, Smith JD, LeCheminant JD, Hurley KS',
                        'year' => 2011,
                        'journal' => 'Journal of Strength and Conditioning Research',
                        'doi_or_url' => null, // TODO: Verify DOI/URL before publishing
                    ],
                ],
            ],
        ];

        foreach ($facts as $item) {
            $sources = $item['sources'];
            unset($item['sources']);

            $fact = Fact::updateOrCreate(
                ['slug' => $item['slug']],
                array_merge($item, [
                    'author_id' => $admin->id,
                    'status' => 'approved',
                    'rejection_reason' => null,
                    'reviewed_by' => $admin->id,
                    'reviewed_at' => $now,
                    'published_at' => $now,
                    'is_flagged' => false,
                    'flagged_reason' => null,
                    'flagged_at' => null,
                ])
            );

            $fact->sources()->delete();
            foreach ($sources as $source) {
                $fact->sources()->create($source);
            }
        }
    }
}
