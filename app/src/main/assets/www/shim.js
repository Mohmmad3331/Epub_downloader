/*
 * Emulates the small part of the WebExtension API that WebToEpub's popup uses,
 * and routes network / file-saving through the Android app (window.AndroidBridge).
 * Injected by tools/build_www.mjs. Note: `browser` is deliberately NOT defined,
 * so WebToEpub takes its Chromium code paths.
 */
(function () {
  "use strict";
  const B = window.AndroidBridge || null;
  const MESSAGES = {"__MSG_button_Advanced_Options__":{"message":"تنظیمات پیشرفته","description":"Label on button to toggle showing 'Advanced Options'"},"__MSG_button_Lib_Library__":{"message":"کتابخانه","description":"Label on button to toggle show 'Library'"},"__MSG_label_Lib_Show_Advanced_Library_Options__":{"message":"نمایش تنظیمات پیشرفتهٔ کتابخانه","description":"Label for checkbox to Show Advanced Library Options"},"__MSG_label_Lib_Compact_View__":{"message":"نمایش فشردهٔ کتابخانه","description":"Label for checkbox to Show Advanced Library Options"},"__MSG_label_Lib_Download_Epub_After_Update__":{"message":"دانلود خودکار EPUB پس از افزوده شدن فصل جدید","description":"Label for checkbox to Download Epubs after update"},"__MSG_label_Lib_Warning_In_Progress___":{"message":"در حال انجام...","description":"Label for Library loading in local storage in progress"},"__MSG_button_Lib_Template_Clear_Library__":{"message":"پاک کردن کتابخانه","description":"Label on button to clear Local Storage"},"__MSG_button_Lib_Template_Export_Library__":{"message":"خروجی گرفتن از کتابخانه","description":"Label on button to export Library in json format"},"__MSG_button_Lib_Template_Import_Library__":{"message":"ورود کتابخانه","description":"Label on button to import Library in json format"},"__MSG_button_Lib_Template_Upload_Epub__":{"message":"آپلود EPUB","description":"Label on button to Upload Epub in Library"},"__MSG_button_Lib_Template_Add_List_To_Library__":{"message":"افزودن رمان‌ها به کتابخانه","description":"Label on button to Add novels to Library in Library"},"__MSG_button_Lib_Template_Add_List_To_Library_Paused__":{"message":"افزودن رمان‌ها به کتابخانه (متوقف)","description":"Label on button to Add novels to Library in Library"},"__MSG_button_Lib_Template_Update_All__":{"message":"به‌روزرسانی همه","description":"Label on button to Update all Epubs"},"__MSG_button_Lib_Template_Delete_EPUB__":{"message":"حذف EPUB","description":"Label on button to Delete EPUB"},"__MSG_button_Lib_Template_Search_new_Chapters__":{"message":"جستجوی فصل‌های جدید","description":"Label on button to Search new Chapters"},"__MSG_button_Lib_Template_Update_new_Chapters__":{"message":"به‌روزرسانی","description":"Label on button to Update new Chapters"},"__MSG_button_Lib_Template_Download_EPUB__":{"message":"دانلود EPUB","description":"Label on button to Download EPUB"},"__MSG_button_Lib_Template_Add_Chapter_from_different_EPUB__":{"message":"افزودن فصل از EPUB دیگر","description":"Label on button to Add Chapter from different EPUB"},"__MSG_button_Lib_Template_Edit_Metadata__":{"message":"ویرایش اطلاعات کتاب","description":"Label on button to show edit options for metadata"},"__MSG_button_Lib_Template_Open_URL__":{"message":"باز کردن آدرس","description":"Label on button to open URL from Library book"},"__MSG_label_Lib_Template_Library_uses__":{"message":"کتابخانه استفاده می‌کند از:","description":"Label in front of the Bytes used in local Storage"},"__MSG_label_Lib_Template_New_Chapter__":{"message":"جدید","description":"Label of x new chapter"},"__MSG_label_Lib_Template_Story_URL__":{"message":"آدرس داستان","description":"Label in front of 'Story URL' input"},"__MSG_label_Lib_Template_Filename__":{"message":"نام فایل","description":"Label in front of 'Filename' input"},"__MSG_label_Lib_Template_Warning_URL_Change__":{"message":"هشدار: آدرس را فقط در صورت اطمینان تغییر دهید.","description":"Label for Warning if user changes URL in Library"},"__MSG_label_Lib_Template_Upload_Epub_File_Label__":{"message":"یک فایل EPUB به کتابخانه آپلود کنید.","description":"Label for Upload Epub file in Library"},"__MSG_button_Lib_Template_":{"message":"دکمهٔ نامرئی","description":"Label on button to "},"__MSG_button_Apply_Changes__":{"message":"اعمال تغییرات","description":"Label on button to end manually editing list of URLs to fetch"},"__MSG_button_Clear_Url__":{"message":"پاک کردن آدرس","description":"Label on button to erase the Cover Image URL text"},"__MSG_button_Close_ReadingList__":{"message":"بستن","description":"Label on button to stop showing the Reading List"},"__MSG_button_Copy_Urls_To_Clipboard__":{"message":"کپی آدرس‌ها","description":"Label on button that copies selected chapter URLs to clipboard"},"__MSG_button_Edit_Chapter_Urls__":{"message":"ویرایش آدرس فصل‌ها","description":"Label on button to allow manually editing list of URLs to fetch"},"__MSG_button_error_Cancel__":{"message":"انصراف","description":"Label on 'Cancel' button when show error"},"__MSG_button_error_Skip__":{"message":"رد کردن","description":"Label on 'Skip' button when show error"},"__MSG_button_error_OK__":{"message":"تأیید","description":"Label on 'OK' button when show error"},"__MSG_button_error_Retry__":{"message":"تلاش دوباره","description":"Label on 'Retry' button when show error"},"__MSG_button_error_Open_URL__":{"message":"باز کردن آدرس برای کپچا","description":"Label on 'Open URL for Captcha' button when show error HTTP 403"},"__MSG_button_error_Copy_URL__":{"message":"کپی آدرس برای کپچا","description":"Label on 'Copy URL for Captcha' button when show error HTTP 403"},"__MSG_button_error_Block_URL__":{"message":"مسدود کردن این سایت برای درخواست‌های بعدی","description":"Label on 'Block Website for future requests' button when show error HTTP 403"},"__MSG_button_finished_default_parser__":{"message":"اعمال","description":"Label on button to finish configuring default parser"},"__MSG_button_Help__":{"message":"راهنما...","description":"Label on button launch help page"},"__MSG_button_load_and_analyse__":{"message":"بارگذاری و تحلیل","description":"Label on button to try loading url given by 'Starting URL'"},"__MSG_button_load_Metadata__":{"message":"بارگذاری اطلاعات بیشتر","description":"Label on button to toggle Load and Analyse Additional Metadata"},"__MSG_button_Pack_EPUB__":{"message":"ساخت EPUB","description":"Label on button to create the EPUB"},"__MSG_button_Add_to_Library__":{"message":"افزودن به کتابخانه","description":"Label on button to create the EPUB and Add it to the Library"},"__MSG_button_Pause_to_Library__":{"message":"توقف افزودن به کتابخانه","description":"Label on button to Pause the download"},"__MSG_button_Reset__":{"message":"بازنشانی","description":"Label on button that clears the dialog"},"__MSG_button_Reload__":{"message":"بارگذاری مجدد","description":"Label on 'Reload' button under 'Developer Stuff'"},"__MSG_button_Remove__":{"message":"حذف","description":"Label on button to remove an entry from Reading List"},"__MSG_button_Reset_stylesheet__":{"message":"بازنشانی شیوه‌نامه به پیش‌فرض","description":"Label on button to remove all changes to stylesheet and set to default value"},"__MSG_button_Reverse_Chapter_Urls_Order__":{"message":"معکوس کردن ترتیب فصل‌ها","description":"Label on button to change order of chapters from last to first"},"__MSG_button_Select_All__":{"message":"انتخاب همه","description":"Label on button to set all chapters to selected"},"__MSG_button_test_default_parser__":{"message":"آزمایش","description":"Label on button to test default parser settings"},"__MSG_button_Unselect_All__":{"message":"لغو انتخاب همه","description":"Label on button to unselect all chapters"},"__MSG_button_View_Filters__":{"message":"فیلترها","description":"Label on button and header to show available filters"},"__MSG_button_View_Reading_List__":{"message":"نمایش فهرست مطالعه","description":"Label on button to show Reading List"},"__MSG_button_Write_Options_to_file__":{"message":"ذخیرهٔ تنظیمات در فایل","description":"Label on button to write options to a file"},"__MSG_column_Include__":{"message":"شامل؟","description":"The 'include this chapter' checkbox column in the table of chapters."},"__MSG_column_Title__":{"message":"عنوان","description":"The 'name of chapter' column in the table of chapters."},"__MSG_column_URL__":{"message":"آدرس","description":"The 'URL to get chapter from' column in the table of chapters."},"__MSG_label_Add_Information_Page_To_Epub__":{"message":"افزودن صفحهٔ اطلاعات به EPUB","description":"Label for checkbox to add 'Information' page at beginning of Epub"},"__MSG_label_Advanced_Options_Visible_By_Default__":{"message":"نمایش پیش‌فرض تنظیمات پیشرفته","description":"Label for checkbox to make Advanced Options visible when UI opens"},"__MSG_label_Author__":{"message":"نویسنده","description":"Label in front input for novel's Author"},"__MSG_label_Auto_Parser_Select_Includes_Baka_Tsuki_Series_Page_Parser__":{"message":"انتخاب خودکار پارسر شامل پارسر صفحهٔ مجموعهٔ Baka-Tsuki شود","description":"Label for checkbox to toggle logic that picks parser to use for a web page to include the Baka-Tsuki Series Page Parser"},"__MSG_label_Chapter_Count__":{"message":"تعداد فصل‌ها:","description":"Label for number of chapters in range"},"__MSG_label_Chapters_Page_In_Chapters_List__":{"message":"افزودن صفحهٔ فهرست به فهرست فصل‌ها","description":"Label for checkbox to toggle adding the page with chapters to list of pages to fetch"},"__MSG_label_Compress_Images__":{"message":"فشرده‌سازی تصاویر","description":"Label for checkbox and value to compress images to a certain size"},"__MSG_label_Compress_Images_Animated__":{"message":"تبدیل تصاویر متحرک به یک فریم (GIF, APNG, WebP)","description":"Label for animated compression checkbox"},"__MSG_label_Compress_Images_JPG_Cover__":{"message":"محدود کردن جلد به JPEG","description":"Label for JPEG cover restriction checkbox"},"__MSG_label_Compress_Images_Format__":{"message":"قالب تصاویر فشرده","description":"Label for mime type of compressed image"},"__MSG_label_Compress_Images_Resolution__":{"message":"وضوح تصاویر فشرده","description":"Label for number input for maximum dimension size of pixel height or width in image"},"__MSG_label_Cover_from_URL__":{"message":"جلد از آدرس:","description":"Label for checkbox to toggle between picking cover image from list or with a URL"},"__MSG_label_Cover_Image_URL__":{"message":"آدرس تصویر جلد:","description":"Label for input to give cover image as URL"},"__MSG_label_Create_Epub_3__":{"message":"ساخت EPUB 3","description":"Label for checkbox to choose between EPUB 2 and 3"},"__MSG_label_File_Author_as__":{"message":"نویسندهٔ فایل به‌صورت","description":"Label in front of input for author's name should be filed (in Advanced settings)."},"__MSG_label_Default_Parser_Chapter_Title_CSS__":{"message":"انتخاب‌گر CSS برای عنوان فصل:","description":"Label in front of input for CSS selector to find element holding title of a chapter"},"__MSG_label_Default_Parser_Content_CSS__":{"message":"(الزامی) انتخاب‌گر CSS برای متنی که باید در EPUB قرار گیرد:","description":"Label in front of input for CSS selector to find element holding content to put into EPUB"},"__MSG_label_Default_Parser_HostName__":{"message":"نام میزبان:","description":"Label in front of input for hostname in URL to use these settings for."},"__MSG_label_Default_Parser_Test_Chapter_Url__":{"message":"آدرس فصل اول:","description":"Label in front of input for URL to test default parser settings."},"__MSG_label_Default_Parser_Unwanted_Elements_CSS__":{"message":"انتخاب‌گر CSS برای عناصری که باید حذف شوند:","description":"Label in front input for CCS selector for elements to remove"},"__MSG_label_Edit_URLs_Hint__":{"message":"می‌توانید آدرس‌ها را به‌صورت HTML یا فهرست ساده (هر خط یک آدرس) ویرایش کنید.","description":"Label in Edit Chapter URLs to help the user."},"__MSG_label_Element_With_Chapter_Content__":{"message":"عنصر حاوی متن فصل:","description":"Label in front input for type of element holding each chapter's content"},"__MSG_label_Filename__":{"message":"نام فایل","description":"Label in front input for file to save EPUB as"},"__MSG_label_Developer_Stuff__":{"message":"ابزار توسعه‌دهنده:","description":"Label for checkbox to show/hide buttons for developer testing (in Advanced settings)."},"__MSG_label_Fetch_Highest_Resolution_Images__":{"message":"دریافت تصاویر با بالاترین وضوح","description":"Label for checkbox to get EPUB to include highest resolution images available (in Advanced settings)."},"__MSG_label_Include_in_Reading_List__":{"message":"افزودن به فهرست مطالعه","description":"Label for checkbox to add/remove title from Reading List of tracked titles."},"__MSG_label_Include_URL_of_Images__":{"message":"افزودن آدرس تصاویر","description":"Label for checkbox to record source URL of images into EPUB (in Advanced settings)."},"__MSG_label_Language__":{"message":"زبان","description":"Label in front input for language EPUB will be in"},"__MSG_label_no_additional_metadata__":{"message":"بدون اطلاعات اضافی","description":"No tags and description in metadata"},"__MSG_label_auto_search_metadata__":{"message":"جستجوی خودکار اطلاعات در novelupdates (زمان‌بر)","description":"auto search Metadata on novelupdates"},"__MSG_label_less_tags__":{"message":"برچسب‌های کمتر","description":"Only extract genre"},"__MSG_label_Show_More_Metadata_Options__":{"message":"نمایش گزینه‌های بیشتر اطلاعات","description":"Show more Metadata options to user"},"__MSG_label_Manual_Delay_Per_Chapter__":{"message":"تأخیر برای هر فصل (میلی‌ثانیه)","description":"Delay per chapter in ms"},"__MSG_label_Manually_Select_Parser__":{"message":"انتخاب دستی پارسر:","description":"Label for menu to change parser (in advanced options section)"},"__MSG_label_Max_chapters_per_epub__":{"message":"حداکثر فصل در هر EPUB","description":"Label for control to set max chapters to put in single EPUB"},"__MSG_label_Max_pages_to_fetch_simultaneously__":{"message":"حداکثر صفحات همزمان","description":"Label for drop down for maximum number of web pages to request at same time"},"__MSG_label_Metadata_description__":{"message":"توضیحات کتاب","description":"Preview description from the epub in Calibre"},"__MSG_label_Metadata_publisher__":{"message":"ناشر","description":"Label for Epub publisher"},"__MSG_label_Metadata_date_published__":{"message":"تاریخ انتشار","description":"Label for the original publication date"},"__MSG_label_Custom_Filename__":{"message":"نام فایل دلخواه","description":"Custom Filename input"},"__MSG_label_Metadata_subject__":{"message":"برچسب‌ها","description":"Tags for epub"},"__MSG_label_Metadata_Save__":{"message":"ذخیرهٔ اطلاعات","description":"Label on button to Save Metadata"},"__MSG_label_Metadata_URL__":{"message":"آدرس اطلاعات اضافی","description":"Additional Metadata URL"},"__MSG_label_Override_Default_Minimum_Delay__":{"message":"جایگزینی تأخیر هر فصل (در صورت امکان)","description":"Override Delay per chapter Value (where applicable)"},"__MSG_label_Overwrite_Epub_When_Filename_Duplicte__":{"message":"جایگزینی فایل EPUB هم‌نام","description":"Label for checkbox to toggle between 'overwrite existing Epub files' and 'make names unique'"},"__MSG_label_Password__":{"message":"گذرواژه","description":"Label for textbox to collect password needed for site"},"__MSG_label_Range_End_Chapter__":{"message":"فصل آخر","description":"Label in front of drop down for selecting last chapter to include in epub"},"__MSG_label_Range_Start_Chapter__":{"message":"فصل اول","description":"Label in front of drop down for selecting first chapter to include in epub"},"__MSG_label_Read_Options_from_file__":{"message":"خواندن تنظیمات از فایل:","description":"Label in front of button to read Options from a file"},"__MSG_label_Remove_Author_Notes__":{"message":"حذف یادداشت‌های نویسنده","description":"Label for checkbox to remove Author Notes from chapters"},"__MSG_label_Remove_Chapter_Number__":{"message":"حذف شمارهٔ فصل‌ها","description":"Label for checkbox to remove Chapter Numbers from chapter titles"},"__MSG_label_Remove_Original__":{"message":"حذف متن اصلی/خام","description":"Label for checkbox to remove Original text from chapters"},"__MSG_label_Select_Translation_Google__":{"message":"دانلود متن خام (بدون ورود)","description":"Label for radio checkbox Google"},"__MSG_label_Select_Retry_Longer__":{"message":"تلاش مجدد تا یک ساعت (وقتی برنامه گیر کرده به نظر می‌رسد)","description":"Label for Retry longer"},"__MSG_label_Remove_Translated__":{"message":"حذف متن ترجمه‌شده","description":"Label for checkbox to remove Translated text from chapters"},"__MSG_label_Remove_Duplicate_Images__":{"message":"حذف تصاویر تکراری:","description":"Label for checkbox to remove duplicate images from gallery (in cover images section)"},"__MSG_label_Remove_Superscript_From_Alternate_Translations__":{"message":"حذف بالانویس از ترجمه‌های جایگزین","description":"Label for checkbox to convert superscripted alternate translations into inline text"},"__MSG_label_Series__":{"message":"مجموعه","description":"Label in front input for series Novel is part of"},"__MSG_label_Show_Chapter_Urls__":{"message":"نمایش آدرس فصل‌ها","description":"Label for checkbox to toggle First and Last Chapter selectors between URLs and Titles"},"__MSG_label_Skip_Images__":{"message":"نادیده گرفتن تصاویر","description":"Label for checkbox to not include images in EPUB"},"__MSG_label_Starting_URL__":{"message":"آدرس شروع","description":"Label in front of 'URL' input"},"__MSG_label_Skip_Chapters_That_Fail_Fetch__":{"message":"رد کردن فصل‌هایی که خطای 404 می‌دهند","description":"Label in front of checkbox for skipping chapters that can't be fetched"},"__MSG_label_Stylesheet__":{"message":"شیوه‌نامه:","description":"Label in front of edit field for setting the stylesheet (in Advanced settings)."},"__MSG_label_Theme__":{"message":"پوسته","description":"Label for drop down list to select theme colour."},"__MSG_label_Title__":{"message":"عنوان","description":"Label in front of input for Novel's title."},"__MSG_label_Translator__":{"message":"مترجم","description":"Label in front of input for Translator (in Advanced settings)."},"__MSG_label_Use_Full_Title_As_File_Name__":{"message":"استفاده از عنوان کامل به‌عنوان نام فایل","description":"Label in front of checkbox to choose if Epub's filename will be truncated or not."},"__MSG_label_Remove_Illegal_Character_From_Filename_On_Download__":{"message":"حذف نویسه‌های غیرمجاز از نام فایل","description":"Label in front of checkbox to choose if Epub's filename will have it's illegal character removed or not."},"__MSG_label_Use_SVG_for_Images__":{"message":"استفاده از <svg> برای تصاویر","description":"Label in front of checkbox to choose between <img> and <svg> elements for images."},"__MSG_label_Remove_Next_and_Previous_Chapter_Hyperlinks__":{"message":"حذف پیوندهای فصل بعدی و قبلی","description":"Remove hyperlinks to the previous and next chapter that may appear in chapter pages."},"__MSG_label_Using_Default_Parser__":{"message":"برای این آدرس پارسر اختصاصی پیدا نشد و پارسر پیش‌فرض استفاده می‌شود. لطفاً مشخص کنید متن هر صفحه از کجا برداشته شود.","description":"Warning message when can't figure out how to extract info from web page."},"__MSG_label_Volume__":{"message":"جلد","description":"Label in front of input for novel's position in series."},"__MSG_label_No_Download_Popup__":{"message":"پنجرهٔ «ذخیره به‌عنوان» نمایش داده نشود","description":"Label for checkbox to download the final epub without a popup"},"__MSG_label_Disable_Shift_Click_Alert__":{"message":"غیرفعال کردن هشدار انتخاب با Shift+کلیک","description":"Label for checkbox to disable the alert shown when user shift-clicks to select multiple chapters"},"__MSG_label_Disable_Image_Res_Error__":{"message":"غیرفعال کردن هشدار شکست دریافت تصویر با وضوح بالا","description":"Label for checkbox to disable warnings when high resolution image fetch fails and lower resolution is used instead"},"__MSG_label_Disable_Webp_Image_Format_Error__":{"message":"غیرفعال کردن هشدار سازگاری قالب WebP","description":"Label for checkbox to disable warnings that WebP format images may not render in epub viewers"},"__MSG_label_Write_Error_History_To_File__":{"message":"ذخیرهٔ پیام‌های خطا در فایل","description":"Label for checkbox to write recent error messages to file"},"__MSG_More_than_max_chapters_selected__":{"message":"هشدار: $selectedCount$ فصل انتخاب شده است. برای افزودن همه «تأیید» و برای افزودن فقط $maxChapters$ فصل اول «انصراف» را بزنید.","description":"Error message when fetch of an image file fails.","placeholders":{"selectedCount":{"content":"$1"},"maxChapters":{"content":"$2"}}},"__MSG_option_Class_Is__":{"message":"کلاس برابر است با","description":"Content is element of specified class."},"__MSG_option_Class_Starts_With__":{"message":"کلاس شروع می‌شود با","description":"Content is element having a class name starting with."},"__MSG_option_First_Found__":{"message":"اولین مورد یافت‌شده","description":"Content is first element of specified type found."},"__MSG_option_ID_Is__":{"message":"شناسه برابر است با","description":"Content is element with specified ID."},"__MSG_option_ID_Starts_With__":{"message":"شناسه شروع می‌شود با","description":"Content is element having an ID starting with."},"__MSG_option_ID_Theme_Always_Dark__":{"message":"همیشه تیره","description":"GUI will always use dark mode theme."},"__MSG_option_ID_Theme_Always_Light__":{"message":"همیشه روشن","description":"GUI will always use light mode theme."},"__MSG_option_ID_Theme_OS_Selection__":{"message":"پیروی از تنظیم سیستم","description":"GUI will use OS's selection of light or dark mode."},"__MSG_Searching_For_URLs_Please_Wait__":{"message":"در حال جستجوی آدرس‌ها. لطفاً صبر کنید.","description":"Message shown while looking for list of Chapter URLs."},"__MSG_option_value_auto__":{"message":"خودکار","description":"Generic option text for 'automatic'"},"__MSG_Shift_Click__":{"message":"برای انتخاب یا لغو انتخاب یک بازه از فصل‌ها، روی کادر فصل اول بزنید و با نگه داشتن Shift روی فصل آخر بزنید.","description":"Tell user how to shift-click to multiselect."},"__MSG_Tooltip_chapter_downloading__":{"message":"در حال دانلود فصل","description":"Tooltip for chapter download status icon: chapter is currently downloading"},"__MSG_Tooltip_chapter_downloaded__":{"message":"دانلود شد","description":"Tooltip for chapter download status icon: chapter download succeeded"},"__MSG_Tooltip_chapter_sleeping__":{"message":"در انتظار پایان تأخیر فصل","description":"Tooltip for chapter download status icon: waiting for chapter delay time to elapse"},"__MSG_Tooltip_chapter_previously_downloaded__":{"message":"فصل قبلاً دانلود شده","description":"Tooltip for chapter download status icon: chapter has been downloaded before."},"chapterPlaceholderMessage":{"message":"این جایگزین است. دریافت فصل از '$url$' با خطا مواجه شد:\n $error$","description":"Warning message when try to fetch an image and instead get HTML","placeholders":{"url":{"content":"$1"},"error":{"content":"$2"}}},"convertToXhtmlWarning":{"message":"هشدار: تبدیل فصل '$chapter$' از '$url$' به XHTML معتبر ممکن نشد. ممکن است برنامهٔ خواندن EPUB آن فصل را نشان ندهد.\nخطا: ($error$)","description":"Warning message when try to fetch an image and instead get HTML","placeholders":{"chapter":{"content":"$1"},"url":{"content":"$2"},"error":{"content":"$3"}}},"defaultAuthor":{"message":"نویسنده مشخص نشده","description":"Default author value to use when one is not supplied"},"defaultTitle":{"message":"عنوان مشخص نشده","description":"Default UUID value to use when one is not supplied"},"defaultUUID":{"message":"UUID مشخص نشده","description":"Default UUID value to use when one is not supplied"},"errorEditMetadata":{"message":"هنگام ویرایش اطلاعات کتاب خطایی رخ داد. متن موردنظر در OEBPS/content.opf پیدا نشد.","description":"Error message when regex can't find the string to replace in OEBPS/content.opf"},"errorAddToLibraryLibraryAddPageWithChapters":{"message":"«افزودن به کتابخانه» با گزینهٔ پیشرفتهٔ «افزودن صفحهٔ فهرست به فهرست فصل‌ها» کار نمی‌کند.","description":"Error message when user tries to Add to Library if Add Page with Chapters to Chapters List is enabled"},"errorContentNotFound":{"message":"عنصر محتوا در صفحهٔ '$url$' پیدا نشد.","description":"Warning message when can't find content element for a web page","placeholders":{"url":{"content":"$1"}}},"errorIllegalFileName":{"message":"نام فایل '$filename$' نباید شامل این نویسه‌ها باشد: $illegalCharacters$","description":"Warning message when filename isn't legal","placeholders":{"filename":{"content":"$1"},"illegalCharacters":{"content":"$2"}}},"gotHtmlExpectedImageWarning":{"message":"دریافت نسخهٔ با وضوح بالای تصویر '$url$' ناموفق بود. از نسخهٔ کم‌وضوح استفاده می‌شود.","description":"Warning message when try to fetch an image and instead get HTML","placeholders":{"url":{"content":"$1"}}},"httpFetchCanRetry":{"message":"این خطا موقتی است. چند دقیقه بعد دوباره امتحان کنید.","description":"Added message that retrying HTTP operation may succeed."},"htmlFetchFailed":{"message":"دریافت آدرس '$url$' با خطای شبکه $err$ ناموفق بود.","description":"Error message when fetch of a web page fails.","placeholders":{"url":{"content":"$1"},"err":{"content":"$2"}}},"imageFetchFailed":{"message":"دریافت تصویر '$imageUrl$' برای صفحهٔ '$pageUrl$' با خطای شبکه $err$ ناموفق بود.","description":"Error message when fetch of an image file fails.","placeholders":{"imageUrl":{"content":"$1"},"pageUrl":{"content":"$2"},"err":{"content":"$3"}}},"imgurFetchFailed":{"message":"هشدار: دریافت تصویر imgur '$imageUrl$' برای صفحهٔ '$pageUrl$' با خطای شبکه $err$ ناموفق بود.","description":"Error message when fetch of an image file fails.","placeholders":{"imageUrl":{"content":"$1"},"pageUrl":{"content":"$2"},"err":{"content":"$3"}}},"noChaptersFound":{"message":"فصلی پیدا نشد. شاید این صفحهٔ اصلی رمان نیست.","description":"Warning message when parser can't find list of chapters."},"informationPageTitle":{"message":"اطلاعات","description":"Title of page that gives information on epub."},"noChaptersFoundAndFetchClicked":{"message":"فصلی پیدا نشد.","description":"Warning message.  Developer has clicked 'Fetch Chapters' when there are none."},"noImagesFound":{"message":"تصویری پیدا نشد.","description":"Warning message.  Developer has clicked 'Fetch Images' when there are none."},"noImagesFoundLabel":{"message":"تصویری پیدا نشد","description":"Text put in images table when no images are found."},"errorMobileModeDetected":{"message":"You use WebToEpub in the Mobile view please change the tab to the Desktop version.\nIn Firefox for Android ⋮-> Desktop site -> On\n\nThe website from which you start WebToEpub also needs to be in the Desktop view.","description":"Warning message when the user is in Mobile mode."},"noParserFound":{"message":"برای این آدرس پارسر اختصاصی پیدا نشد و پارسر پیش‌فرض استفاده می‌شود. باید مشخص کنید متن هر فصل از کجا برداشته شود.","description":"Warning message when can't figure out how to extract info from web page."},"parserDisabledNotification":{"message":"پشتیبانی از این سایت به درخواست صاحبانش غیرفعال شده است.","description":"Warning message when user tries to process disabled parser."},"setCover":{"message":"تنظیم جلد","description":"Label for checkboxes used to select the cover image."},"tableOfContentsUrl":{"message":"آدرس فهرست مطالب:","description":"Label on information page for URL where Table of Contents came from."},"unhandledFieldTypeError":{"message":"خطا: نوع فیلد پشتیبانی نمی‌شود.","description":"Internal message for developer."},"warning403ErrorResponse":{"message":"هشدار: سایت '$host$' خطای دسترسی (403) داد.\nشاید لازم باشد وارد سایت شوید یا سایت را عادی باز کنید تا صفحهٔ Cloudflare یا کپچا را رد کنید.\nاگر خیلی سریع دانلود می‌کنید، «تأخیر برای هر فصل» را در تنظیمات پیشرفته افزایش دهید.","description":"Warning message for user when site sends a 403 response.","placeholders":{"host":{"content":"$1"}}},"wait403ErrorResponse":{"message":"صبر کنید تا Cloudflare یا ورود انجام شود.","description":"Wait message for user when site sends a 403 response."},"warning429ErrorResponse":{"message":"هشدار: سایت '$host$' خواسته سرعت درخواست‌ها کمتر شود. برنامه صبر می‌کند تا سایت اجازه دهد. اگر درست نشد، «تأخیر برای هر فصل» را در تنظیمات پیشرفته افزایش دهید.","description":"Warning message for user when site sends a 429 response.","placeholders":{"host":{"content":"$1"}}},"warningChapterTabLoader":{"message":"این سایت برای دانلود فصل‌ها به باز کردن تب مرورگر نیاز دارد و ممکن است روی موبایل کار نکند.","description":"Warning shown when the selected parser uses browser tabs to download chapters."},"warningNoChapterUrl":{"message":"خطا: آدرس فصلی برای آزمایش وارد نشده است.","description":"Warning message when user tries to test the Default Parser without supplying a Chapter URL to test against."},"warningNoVisibleContent":{"message":"هشدار: عنصر محتوا در صفحهٔ '$url$' متن قابل‌نمایشی ندارد.","description":"Warning message when content element for a page has nothing viewable","placeholders":{"url":{"content":"$1"}}},"warningWebpImage":{"message":"هشدار: تصویر '$filename$' با قالب webp است و ممکن است برنامهٔ خواندن آن را نشان ندهد.","description":"Warning message when downloaded image is in webp format","placeholders":{"filename":{"content":"$1"}}}};
  const VERSION = "1.0.15.10";
  const BASE = location.origin + location.pathname.replace(/[^/]*$/, "");

  // ---------- helpers ----------
  function makeEvent() {
    const ls = new Set();
    return {
      addListener: f => ls.add(f), removeListener: f => ls.delete(f),
      hasListener: f => ls.has(f), _fire: (...a) => ls.forEach(f => { try { f(...a); } catch (e) { console.error(e); } })
    };
  }
  function bytesToB64(bytes) {
    let s = "", CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  function b64ToBytes(b64) {
    const bin = atob(b64), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  // support both callback and promise styles of the chrome.* APIs
  function api(cbIndex, impl) {
    return function (...args) {
      const cb = typeof args[args.length - 1] === "function" ? args.pop() : null;
      const p = Promise.resolve().then(() => impl(...args));
      if (cb) { p.then(r => cb(r), e => { chrome.runtime.lastError = { message: String(e && e.message || e) }; cb(undefined); chrome.runtime.lastError = undefined; }); return undefined; }
      return p;
    };
  }

  // ---------- storage (IndexedDB key/value) ----------
  const dbP = new Promise((res, rej) => {
    const r = indexedDB.open("w2e-android", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  async function tx(mode, fn) {
    const db = await dbP;
    return new Promise((res, rej) => {
      const t = db.transaction("kv", mode), s = t.objectStore("kv");
      let out; try { out = fn(s); } catch (e) { rej(e); return; }
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
      t.onerror = () => rej(t.error);
    });
  }
  async function allEntries() {
    const db = await dbP;
    return new Promise((res, rej) => {
      const t = db.transaction("kv", "readonly"), s = t.objectStore("kv");
      const keys = s.getAllKeys(), vals = s.getAll();
      t.oncomplete = () => { const o = {}; keys.result.forEach((k, i) => o[k] = vals.result[i]); res(o); };
      t.onerror = () => rej(t.error);
    });
  }
  const storageLocal = {
    get: api(1, async keys => {
      const all = await allEntries();
      if (keys == null) return all;
      const out = {};
      if (typeof keys === "string") keys = [keys];
      if (Array.isArray(keys)) keys.forEach(k => { if (k in all) out[k] = all[k]; });
      else Object.keys(keys).forEach(k => { out[k] = (k in all) ? all[k] : keys[k]; });
      return out;
    }),
    set: api(1, async items => { await tx("readwrite", s => { Object.entries(items).forEach(([k, v]) => s.put(v, k)); }); }),
    remove: api(1, async keys => { if (typeof keys === "string") keys = [keys]; await tx("readwrite", s => keys.forEach(k => s.delete(k))); }),
    clear: api(0, async () => { await tx("readwrite", s => s.clear()); }),
    getBytesInUse: api(1, async () => {
      const all = await allEntries();
      let n = 0; for (const v of Object.values(all)) { try { n += JSON.stringify(v).length; } catch (e) { /* blobs */ } }
      return n;
    })
  };

  // ---------- native fetch ----------
  const origFetch = window.fetch.bind(window);
  const pending = new Map();
  let nextId = 1;
  window.__nativeFetchDone = function (id, json) {
    const p = pending.get(id); if (!p) return;
    pending.delete(id);
    const r = JSON.parse(json);
    if (r.error) p.reject(new TypeError(r.error)); else p.resolve(r);
  };
  const dnrRules = [];
  const verifyTried = new Set();
  let verifyResolve = null;
  window.__verifyDone = ok => { if (verifyResolve) { const r = verifyResolve; verifyResolve = null; r(!!ok); } };
  function verifySite(url) {
    return new Promise(resolve => { verifyResolve = resolve; B.openVerify(url); });
  }
  function urlFilterToRegex(f) {
    let s = f.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\^/g, "[/?&=:]?");
    if (s.startsWith("\\|\\|")) s = "^https?://([^/]*\\.)?" + s.slice(4); else if (s.startsWith("\\|")) s = "^" + s.slice(2);
    return new RegExp(s, "i");
  }
  function applyRules(url, headers) {
    for (const rule of dnrRules) {
      const c = rule.condition || {}, a = rule.action || {};
      if (a.type !== "modifyHeaders") continue;
      if (c.urlFilter && !urlFilterToRegex(c.urlFilter).test(url)) continue;
      if (c.regexFilter && !new RegExp(c.regexFilter, "i").test(url)) continue;
      (a.requestHeaders || []).forEach(h => {
        if (h.operation === "remove") headers.delete(h.header);
        else if (h.operation === "append") headers.append(h.header, h.value);
        else headers.set(h.header, h.value);
      });
    }
  }
  async function bodyToB64(body, headers) {
    if (body == null) return "";
    if (typeof body === "string") return bytesToB64(new TextEncoder().encode(body));
    if (body instanceof URLSearchParams) {
      if (!headers.has("content-type")) headers.set("content-type", "application/x-www-form-urlencoded;charset=UTF-8");
      return bytesToB64(new TextEncoder().encode(body.toString()));
    }
    if (body instanceof Blob) return bytesToB64(new Uint8Array(await body.arrayBuffer()));
    if (body instanceof ArrayBuffer) return bytesToB64(new Uint8Array(body));
    if (ArrayBuffer.isView(body)) return bytesToB64(new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
    if (body instanceof FormData) {
      const r = new Response(body); // let the browser serialise multipart
      headers.set("content-type", r.headers.get("content-type"));
      return bytesToB64(new Uint8Array(await r.arrayBuffer()));
    }
    return bytesToB64(new TextEncoder().encode(String(body)));
  }
  window.fetch = async function (input, init) {
    init = init || {};
    const isReq = typeof Request !== "undefined" && input instanceof Request;
    const url = new URL(isReq ? input.url : String(input), location.href).href;
    if (!B || !/^https?:/i.test(url) || url.startsWith(BASE)) return origFetch(input, init);
    const method = (init.method || (isReq ? input.method : "GET")).toUpperCase();
    const headers = new Headers(init.headers || (isReq ? input.headers : undefined));
    applyRules(url, headers);
    let body = init.body;
    if (body === undefined && isReq && method !== "GET" && method !== "HEAD") body = await input.clone().arrayBuffer();
    const bodyB64 = await bodyToB64(body, headers);
    const hobj = {}; headers.forEach((v, k) => hobj[k] = v);
    const signal = init.signal || (isReq ? input.signal : null);
    if (signal && signal.aborted) throw new DOMException("Aborted", "AbortError");
    const callNative = () => new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      if (signal) signal.addEventListener("abort", () => { pending.delete(id); B.cancelFetch(id); reject(new DOMException("Aborted", "AbortError")); });
      B.fetch(id, url, method, JSON.stringify(hobj), bodyB64, (init.redirect || "follow"));
    });
    let result = await callNative();
    // Cloudflare / captcha wall: let the user pass it once in an in-app browser, then retry
    const host = new URL(url).hostname;
    const lower = {}; Object.entries(result.headers || {}).forEach(([k, v]) => lower[k.toLowerCase()] = String(v));
    if ((result.status === 403 || result.status === 503) && (/cloudflare/i.test(lower.server || "") || lower["cf-mitigated"]) && !verifyTried.has(host)) {
      verifyTried.add(host);
      if (await verifySite(url)) result = await callNative();
    }
    const h = new Headers();
    Object.entries(result.headers || {}).forEach(([k, v]) => { if (k.toLowerCase() !== "set-cookie") { try { h.append(k, v); } catch (e) { /* ignore */ } } });
    const nullBody = [101, 204, 205, 304].includes(result.status);
    const resp = new Response(nullBody ? null : b64ToBytes(result.body), { status: result.status, statusText: result.statusText || "", headers: h });
    Object.defineProperty(resp, "url", { value: result.url || url });
    Object.defineProperty(resp, "redirected", { value: (result.url || url) !== url });
    return resp;
  };

  // ---------- chrome.* ----------
  const downloadsChanged = makeEvent();
  let downloadId = 1;
  async function saveToDownloads(options) {
    if (!B) throw new Error("Saving files needs the Android app");
    const resp = await origFetch(options.url);
    const bytes = new Uint8Array(await resp.arrayBuffer());
    const name = options.filename || "download.epub";
    const err = B.saveBegin(name);
    if (err) throw new Error(err);
    const CH = 768 * 1024;
    for (let i = 0; i < bytes.length; i += CH) B.saveChunk(bytesToB64(bytes.subarray(i, i + CH)));
    const res = B.saveEnd();
    if (res && res.startsWith("ERROR:")) throw new Error(res.slice(6));
  }
  const domainToUrl = d => "https://" + String(d).replace(/^\./, "") + "/";
  const chromeShim = {
    runtime: {
      lastError: undefined,
      getURL: p => BASE + String(p || "").replace(/^\//, ""),
      getManifest: () => ({ manifest_version: 3, version: VERSION, name: "WebToEpub" }),
      onMessage: makeEvent(),
      sendMessage: api(0, async () => undefined)
    },
    i18n: {
      getMessage(key, subs) {
        const m = MESSAGES[key] || MESSAGES["__MSG_" + String(key).replace(/^__MSG_|__$/g, "") + "__"];
        if (!m) return "";
        if (subs !== undefined && !Array.isArray(subs)) subs = [subs];
        return m.message.replace(/\$([A-Za-z0-9_@]+)\$/g, (all, name) => {
          const ph = m.placeholders && Object.entries(m.placeholders).find(([k]) => k.toLowerCase() === name.toLowerCase());
          if (!ph) return all;
          return ph[1].content.replace(/\$(\d)/g, (a, n) => (subs && subs[n - 1] !== undefined) ? subs[n - 1] : "");
        });
      },
      getUILanguage: () => "en"
    },
    storage: { local: storageLocal },
    tabs: {
      onUpdated: makeEvent(), onRemoved: makeEvent(),
      create: api(0, async o => { if (B && o && o.url) { if (/^https?:/i.test(o.url) && !o.url.startsWith(BASE)) { verifyTried.add(new URL(o.url).hostname); await verifySite(o.url); } } return { id: 2, url: o && o.url }; }),
      getCurrent: api(0, async () => ({ id: 1, url: location.href })),
      get: api(1, async id => ({ id, url: location.href })),
      query: api(1, async () => [{ id: 1, url: location.href, active: true }]),
      update: api(2, async () => ({ id: 1 })),
      remove: api(1, async () => undefined),
      sendMessage: api(2, async () => undefined),
      executeScript: api(2, async () => { throw new Error("Loading pages in a tab is not supported in the Android app"); })
    },
    scripting: { executeScript: api(1, async () => { throw new Error("Loading pages in a tab is not supported in the Android app"); }) },
    downloads: {
      onChanged: downloadsChanged,
      download: api(1, async options => {
        const id = downloadId++;
        await saveToDownloads(options);
        setTimeout(() => downloadsChanged._fire({ id, state: { current: "complete" } }), 0);
        return id;
      })
    },
    cookies: {
      getAll: api(1, async d => {
        if (!B) return [];
        const url = d.url || domainToUrl(d.domain || location.hostname);
        const raw = B.getCookies(url) || "";
        const host = new URL(url).hostname;
        return raw.split(/;\s*/).filter(Boolean).map(kv => {
          const i = kv.indexOf("=");
          return { name: kv.slice(0, i), value: kv.slice(i + 1), domain: host, path: "/", secure: true, httpOnly: false, session: true };
        });
      }),
      set: api(1, async d => {
        if (B) B.setCookie(d.url || domainToUrl(d.domain), d.name + "=" + d.value + (d.path ? "; Path=" + d.path : "; Path=/") + (d.domain ? "; Domain=" + d.domain : "") + "; Secure");
        return d;
      }),
      remove: api(1, async d => {
        if (B) B.setCookie(d.url, d.name + "=; Max-Age=0; Path=/");
        return d;
      })
    },
    declarativeNetRequest: {
      getSessionRules: api(0, async () => dnrRules.slice()),
      updateSessionRules: api(1, async o => {
        const rm = new Set((o && o.removeRuleIds) || []);
        for (let i = dnrRules.length - 1; i >= 0; i--) if (rm.has(dnrRules[i].id)) dnrRules.splice(i, 1);
        ((o && o.addRules) || []).forEach(r => dnrRules.push(r));
      }),
      Rule: {}
    }
  };
  window.chrome = Object.assign(window.chrome || {}, chromeShim);

  // ---------- app integration ----------
  // Called by the app when a URL is shared into it.
  window.__w2eLoadUrl = function (url) {
    const input = document.getElementById("startingUrlInput");
    const btn = document.getElementById("loadAndAnalyseButton");
    if (!input || !btn) return false;
    input.value = url;
    btn.click();
    return true;
  };
})();
